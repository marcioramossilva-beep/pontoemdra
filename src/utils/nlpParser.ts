import { Funcionario, EventoExtraido, TipoRegistro } from "../types";
import { getTodayISO, addDaysUTC } from "./dateUtils";

/**
 * Normaliza uma string removendo acentos e convertendo para minúsculas.
 */
export function normalizeString(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Tenta encontrar correspondência entre o nome citado e os funcionários cadastrados.
 * 1. Nome completo idêntico (sem acentos)
 * 2. Primeiro nome idêntico
 * 3. Nome citado contido no nome do funcionário
 * 4. Nome do funcionário contido no nome citado
 */
export function matchFuncionarioNome(
  nomeCitado: string,
  funcionarios: Funcionario[]
): { funcionario: Funcionario | null; matchType: "exato" | "primeiro_nome" | "parcial" | "nenhum" } {
  const normCitado = normalizeString(nomeCitado);
  if (!normCitado) {
    return { funcionario: null, matchType: "nenhum" };
  }

  // 1. Nome completo exato
  const exato = funcionarios.find((f) => normalizeString(f.nome) === normCitado);
  if (exato) return { funcionario: exato, matchType: "exato" };

  // 2. Primeiro nome
  const porPrimeiroNome = funcionarios.filter((f) => {
    const primeiroNome = normalizeString(f.nome.split(" ")[0]);
    return primeiroNome === normCitado || normCitado.split(" ")[0] === primeiroNome;
  });

  if (porPrimeiroNome.length === 1) {
    return { funcionario: porPrimeiroNome[0], matchType: "primeiro_nome" };
  }

  // 3. Substring parcial
  const parcial = funcionarios.find((f) => {
    const normF = normalizeString(f.nome);
    return normF.includes(normCitado) || normCitado.includes(normF);
  });

  if (parcial) {
    return { funcionario: parcial, matchType: "parcial" };
  }

  return { funcionario: null, matchType: "nenhum" };
}

/**
 * Parser offline baseado em regras heurísticas para quando a IA online estiver indisponível
 * ou se o app estiver 100% desconectado.
 */
export function parseTextLocally(
  texto: string,
  funcionarios: Funcionario[],
  dataReferencia: string = getTodayISO()
): { eventos: EventoExtraido[]; duvida: string } {
  const eventos: EventoExtraido[] = [];

  // Divide o texto por quebras de linha ou pontos finais / ponto-e-vírgulas
  const sentencas = texto
    .split(/[.;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);

  for (let i = 0; i < sentencas.length; i++) {
    const sentenca = sentencas[i];
    const normSentenca = normalizeString(sentenca);

    // Extrai data
    let data = dataReferencia;
    if (normSentenca.includes("ontem")) {
      data = addDaysUTC(dataReferencia, -1);
    } else if (normSentenca.includes("anteontem")) {
      data = addDaysUTC(dataReferencia, -2);
    } else {
      // Procura formato AAAA-MM-DD ou DD/MM
      const dateIsoMatch = sentenca.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
      if (dateIsoMatch) {
        data = dateIsoMatch[0];
      } else {
        const dateBrMatch = sentenca.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
        if (dateBrMatch) {
          const d = dateBrMatch[1].padStart(2, "0");
          const m = dateBrMatch[2].padStart(2, "0");
          const y = dateBrMatch[3] ? (dateBrMatch[3].length === 2 ? `20${dateBrMatch[3]}` : dateBrMatch[3]) : dataReferencia.slice(0, 4);
          data = `${y}-${m}-${d}`;
        }
      }
    }

    // Extrai minutos
    let minutos: number | null = null;
    const minMatch = sentenca.match(/(\d+)\s*(?:minutos|minuto|min|m\b)/i);
    const horaMatch = sentenca.match(/(\d+)(?:[.,](\d+))?\s*(?:horas|hora|h\b)/i);

    if (minMatch) {
      minutos = parseInt(minMatch[1], 10);
    } else if (horaMatch) {
      const horasInt = parseInt(horaMatch[1], 10);
      const frac = horaMatch[2] ? parseInt(horaMatch[2], 10) : 0;
      minutos = horasInt * 60 + (frac === 5 || frac === 30 ? 30 : 0);
    } else if (normSentenca.includes("meia hora")) {
      minutos = 30;
    } else if (normSentenca.includes("uma hora e meia")) {
      minutos = 90;
    } else if (normSentenca.includes("uma hora")) {
      minutos = 60;
    }

    // Extrai dias de duração (para atestados/licenças)
    let duracaoDias = 1;
    const diasMatch = sentenca.match(/(\d+)\s*(?:dias|dia)/i);
    if (diasMatch) {
      duracaoDias = Math.max(1, parseInt(diasMatch[1], 10));
    }

    // Identifica tipo do evento
    let tipo: TipoRegistro = "atraso";
    let abonada: boolean | null = null;

    const isTre =
      normSentenca.includes("tre") ||
      normSentenca.includes("eleitoral") ||
      normSentenca.includes("justica eleitoral") ||
      normSentenca.includes("justiça eleitoral") ||
      normSentenca.includes("eleicao") ||
      normSentenca.includes("eleição") ||
      normSentenca.includes("mesario") ||
      normSentenca.includes("mesário");

    const isAtestado =
      normSentenca.includes("atestado") ||
      normSentenca.includes("licenca") ||
      normSentenca.includes("medico") ||
      normSentenca.includes("declaracao") ||
      isTre;

    const isFalta =
      normSentenca.includes("falta") ||
      normSentenca.includes("faltou") ||
      normSentenca.includes("ausente") ||
      normSentenca.includes("ausencia") ||
      normSentenca.includes("folga") ||
      isAtestado;

    const isSaida = normSentenca.includes("saida") || normSentenca.includes("saiu") || normSentenca.includes("cedo");
    const isCredito = normSentenca.includes("compensou") || normSentenca.includes("hora extra") || normSentenca.includes("trabalhou a mais") || normSentenca.includes("sabado letivo") || normSentenca.includes("credito");
    const isDebito = normSentenca.includes("vai repor") || normSentenca.includes("repor depois") || normSentenca.includes("a compensar") || normSentenca.includes("debito");
    const isAjuste = normSentenca.includes("ajuste") || normSentenca.includes("correcao");

    if (isFalta) {
      tipo = "falta";
      abonada = isAtestado || normSentenca.includes("abonad") || isTre;
    } else if (isSaida) {
      tipo = "saida_antecipada";
    } else if (isCredito) {
      tipo = "negociacao_credito";
    } else if (isDebito) {
      tipo = "negociacao_debito";
    } else if (isAjuste) {
      tipo = "ajuste";
    } else {
      tipo = "atraso";
    }

    // Tenta encontrar o nome de um funcionário
    let matchedFuncionario: Funcionario | null = null;
    let nomeCitado = "";

    for (const f of funcionarios) {
      const primeiroNome = normalizeString(f.nome.split(" ")[0]);
      const nomeCompleto = normalizeString(f.nome);
      if (normSentenca.includes(nomeCompleto) || normSentenca.includes(primeiroNome)) {
        matchedFuncionario = f;
        nomeCitado = f.nome;
        break;
      }
    }

    // Se nenhum funcionário existente deu match, tenta pegar a primeira palavra em maiúscula
    if (!matchedFuncionario) {
      const words = sentenca.split(/\s+/);
      const possibleName = words.find((w) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+$/.test(w) && !["Hoje", "Ontem", "Atestado", "Faltou", "Atrasou", "Saiu"].includes(w));
      nomeCitado = possibleName || `Funcionário (${i + 1})`;
    }

    // Observação padrão
    let observacao = sentenca;
    if (isTre) {
      observacao = "TRE - Ausência Justificada (Folga Eleitoral)";
    } else if (isAtestado) {
      observacao = "Atestado médico";
    } else if (tipo === "atraso") {
      observacao = "Atraso na entrada";
    } else if (tipo === "saida_antecipada") {
      observacao = "Saída antecipada";
    }

    const matchInfo = matchedFuncionario
      ? { funcionario: matchedFuncionario, matchType: "exato" as const }
      : matchFuncionarioNome(nomeCitado, funcionarios);

    eventos.push({
      tempId: `ev-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      nomeCitado: nomeCitado,
      funcionarioId: matchInfo.funcionario ? matchInfo.funcionario.id : null,
      criarNovoFuncionario: !matchInfo.funcionario,
      novoNome: matchInfo.funcionario ? matchInfo.funcionario.nome : nomeCitado,
      novoCargo: "Professora",
      tipo,
      data,
      minutos,
      abonada,
      impactoBanco: isTre ? false : true, // Para TRE/eleitoral, ausência justificada sem débito
      duracaoDias,
      observacao,
      avisoMatch: !matchInfo.funcionario ? "Funcionário não encontrado no cadastro. Um novo cadastro será criado se confirmado." : undefined,
    });
  }

  return {
    eventos,
    duvida: eventos.length === 0 ? "Não foi possível extrair nenhum evento com clareza." : "",
  };
}
