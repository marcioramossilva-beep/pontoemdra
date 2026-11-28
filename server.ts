import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "5mb" }));

// Lazy Google Gen AI helper
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Health check
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    time: new Date().toISOString(),
  });
});

// Endpoint: Interpretar texto livre do diretor escolar
app.post("/api/interpretar", async (req: Request, res: Response) => {
  try {
    const { texto, dataReferencia, funcionariosCadastrados } = req.body;
    if (!texto || typeof texto !== "string" || !texto.trim()) {
      return res.status(400).json({ error: "Texto não fornecido" });
    }

    const ai = getAI();
    if (!ai) {
      return res.status(503).json({
        error: "GEMINI_API_KEY não configurada no servidor",
        fallback: true,
      });
    }

    const refDate = dataReferencia || new Date().toISOString().split("T")[0];
    const listaFuncionarios = Array.isArray(funcionariosCadastrados)
      ? funcionariosCadastrados.map((f: any) => `${f.nome} (cargo: ${f.cargo || "não especificado"})`).join(", ")
      : "";

    const prompt = `Você é o interpretador do sistema Ponto da EMDRA da escola municipal.
Data de referência de hoje: ${refDate}.
Funcionários cadastrados na escola: [${listaFuncionarios}].

Texto digitado ou ditado pelo diretor:
"""${texto}"""

Instruções críticas:
1. Extraia cada evento mencionado. Uma frase pode conter múltiplos eventos e múltiplas pessoas (ex: "Ana atrasou 20 min hoje e Carlos faltou ontem com atestado de 3 dias").
2. Para cada evento, identifique:
   - "nomeCitado": o nome ou primeiro nome como citado no texto. Tente aproximar ao nome de um funcionário cadastrado se evidente (ex: "Carlos" -> "Carlos Silva"), mantendo o nome do funcionário se reconhecido.
   - "tipo": exatamente um entre: "atraso", "saida_antecipada", "falta", "negociacao_credito", "negociacao_debito", "ajuste".
     * "atraso": atrasou na entrada ou chegou tarde.
     * "saida_antecipada": saiu mais cedo.
     * "falta": não compareceu.
     * "negociacao_credito": trabalhou a mais, fez hora extra, compensou, ajudou em sábado letivo ou evento da escola.
     * "negociacao_debito": precisará sair mais cedo ou faltar e combinou repor depois.
     * "ajuste": correção manual de saldo.
   - "data": no formato "AAAA-MM-DD" (calcule 'ontem', 'anteontem', 'segunda-feira', etc., relativo a ${refDate}). Se nenhuma data for dita, use ${refDate}.
   - "minutos": número inteiro de minutos se especificado no texto (ex: "20 minutos" -> 20; "1 hora e meia" -> 90; "2h" -> 120).
     IMPORTANTE: Se o texto NÃO citar a quantidade de minutos (ex.: só disse "chegou atrasada", ou "falta"), coloque null. NUNCA invente minutos.
   - "abonada": true se for falta com atestado médico, licença médica, nojo, gala, luto, convocação judicial; false se for falta comum não abonada; null se não for do tipo falta.
   - "duracaoDias": número inteiro de dias corridos cobertos pelo atestado/licença (ex: "atestado médico de 3 dias" -> 3; se não especificado ou se for 1 dia, coloque 1).
   - "observacao": breve resumo objetivo do motivo citado (ex: "Atestado médico", "Consulta médica", "Problema com transporte"), sem floreios.
3. Se houver alguma dúvida ou ambiguidade que impreça a certeza, coloque no campo "duvida". Caso contrário, "duvida" deve ser "".
4. NUNCA invente minutos ou datas que não estejam no texto.
5. Retorne APENAS um objeto JSON no formato exato:
{
  "eventos": [
    {
      "nomeCitado": "string",
      "tipo": "atraso | saida_antecipada | falta | negociacao_credito | negociacao_debito | ajuste",
      "data": "AAAA-MM-DD",
      "minutos": null,
      "abonada": null,
      "duracaoDias": 1,
      "observacao": "string"
    }
  ],
  "duvida": ""
}`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const rawText = response.text || "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(rawText.trim());
    } catch {
      // Clean possible fences if any
      const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      parsed = JSON.parse(cleaned);
    }

    return res.json(parsed);
  } catch (error: any) {
    console.error("Erro em /api/interpretar:", error);
    return res.status(500).json({
      error: error.message || "Erro ao processar interpretação",
    });
  }
});

// Endpoint: Q&A sobre dados do Banco de Horas
app.post("/api/perguntar", async (req: Request, res: Response) => {
  try {
    const { pergunta } = req.body;
    const dadosResumo = req.body.dadosResumo || req.body.estadoAtual || {};
    if (!pergunta || typeof pergunta !== "string" || !pergunta.trim()) {
      return res.status(400).json({ error: "Pergunta não fornecida" });
    }

    const ai = getAI();
    if (!ai) {
      return res.status(503).json({
        error: "GEMINI_API_KEY não configurada no servidor",
      });
    }

    const prompt = `Você é o assistente analista do sistema Ponto da EMDRA da Escola Municipal Deputado Renato Azeredo.
Data atual de referência: 09/09/2026. Mês corrente: Setembro/2026.
O diretor da escola fez a seguinte pergunta:
"${pergunta}"

Abaixo está o resumo consolidado, fiel e verídico dos dados atuais do sistema:
\`\`\`json
${JSON.stringify(dadosResumo || {}, null, 2)}
\`\`\`

Pontos de atenção oficiais do mês de Setembro/2026:
- Setembro/2026 possui 35 lançamentos ativos e 1 que foi excluído pela direção em 09/09.
- Única falta NÃO abonada do mês: Maria Helena Mansur da Rocha em 04/09 (Obs: "Faltou na sexta-feira, vai repor"). Gera débito de 1 jornada (240 min) e é a única hoje que pesa no cálculo de alertas da escola.
- Vanessa Aparecida dos Santos Lemos: está com atestado longo de 20 dias (até 28/09), já com 19 registros ativos lançados até hoje (08 a 26/09), todos com falta abonada (sem débito), restando 2 lançamentos automáticos previstos para 27 e 28/09.
- Kelly de Souza Silva (RF Manhã): teve atraso de 2h (120 min) em 08/09.
- Demais ocorrências de setembro: faltas abonadas por atestado/TRE (Maria Rita, Vânia com 4 dias, Wanderson, Glauciene, Sirlei, Vivian, Jardel, Diego do TRE, Márcia Ciências).

Instruções obrigatórias:
1. Responda em português brasileiro de forma direta, clara, profissional e amigável para o diretor.
2. BASEIE-SE ESTRITAMENTE nos números e fatos contidos no JSON e pontos acima. NUNCA invente números, registros, horas ou pessoas que não constam nos dados.
3. Se a pergunta for sobre um funcionário específico, apresente o saldo dele em horas e minutos (ex: 2h40 ou 160 min), a situação (se devedor, em dia ou com crédito), atrasos e faltas registradas.
4. Se a resposta não puder ser confirmada com os dados acima, diga honestamente que a informação não consta no banco de dados atual da escola.`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        temperature: 0.2,
      },
    });

    return res.json({ resposta: response.text || "Sem resposta gerada." });
  } catch (error: any) {
    console.error("Erro em /api/perguntar:", error);
    return res.status(500).json({
      error: error.message || "Erro ao processar pergunta",
    });
  }
});

// Start server with Vite middleware in dev or static files in prod
async function start() {
  try {
    if (process.env.NODE_ENV !== "production") {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), "dist");
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Ponto da EMDRA rodando em http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Erro crítico ao inicializar o servidor:", err);
    process.exit(1);
  }
}

start().catch((err) => {
  console.error("Erro fatal ao iniciar:", err);
  process.exit(1);
});
