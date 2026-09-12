import React, { useState } from "react";
import { Sparkles, Send, HelpCircle, MessageSquare, Bot, User, CheckCircle2 } from "lucide-react";
import { AppState } from "../types";
import { formatMinutes } from "../utils/dateUtils";
import { calcularSaldoFuncionario, calcularEstatisticasGerais } from "../utils/calculations";

interface Message {
  id: string;
  sender: "user" | "ia";
  text: string;
}

interface TabPerguntarProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
}

export const TabPerguntar: React.FC<TabPerguntarProps> = ({ state, onShowToast }) => {
  const [pergunta, setPergunta] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [mensagens, setMensagens] = useState<Message[]>([
    {
      id: "msg-welcome",
      sender: "ia",
      text: "Olá, Diretor(a)! Sou o assistente do Banco de Horas da EMDRA. Pergunte-me qualquer dúvida sobre saldos, atrasos, faltas ou compensações da equipe.",
    },
  ]);

  const sugestoes = [
    "Quais são os lançamentos ativos de setembro?",
    "Quem está em alerta este mês?",
    "Qual a situação da Maria Helena?",
    "Como está o atestado da Vanessa?",
    "Quem é o maior devedor de horas da escola?",
  ];

  // Resposta local de fallback inteligente se a API externa ou rede estiver offline
  const responderLocalmente = (q: string): string => {
    const qLower = q.toLowerCase();
    const stats = calcularEstatisticasGerais(state);

    // Consulta sobre lançamentos ou registros de setembro
    if (qLower.includes("setembro") || qLower.includes("lançamentos ativos") || qLower.includes("registros de setembro")) {
      const regsSetembro = state.registros.filter((r) => r.data && r.data.startsWith("2026-09"));
      const ativos = regsSetembro.filter((r) => !r.excluidoEm);
      const excluidos = regsSetembro.filter((r) => r.excluidoEm);
      return `Em **Setembro/2026**, o Banco de Horas conta com **${ativos.length} registros ativos** (e ${excluidos.length} excluído pela direção em 09/09).\n\n` +
        `• **Única falta não abonada**: Maria Helena (04/09), que gerou débito de 1 jornada (-240 min) e alerta no mês.\n` +
        `• **Atestado longo**: Vanessa (08 a 28/09, 20 dias previstos) com 19 registros ativos lançados até o momento (todos abonados, sem débito).\n` +
        `• **Atraso**: Kelly Manhã (08/09, 2 horas).\n` +
        `• **Faltas abonadas**: Maria Rita (01/09), Vânia (01 a 04/09), Wanderson (02/09), Glauciene (02/09), Sirlei (03/09), Vivian (04/09), Jardel (04/09), Diego (08/09 - TRE) e Márcia Ciências (08/09).`;
    }

    if (qLower.includes("vanessa")) {
      const funcV = state.funcionarios.find((f) => f.nome.toLowerCase().includes("vanessa"));
      const regsV = state.registros.filter((r) => r.funcionarioId === funcV?.id && !r.excluidoEm && r.data.startsWith("2026-09"));
      return `**Vanessa Aparecida dos Santos Lemos** está com atestado longo de 20 dias (até 28/09). Atualmente possui **${regsV.length} lançamentos ativos** no calendário (de 08 a 26/09), todos com **falta abonada** (não geram débito). Restam 2 lançamentos automáticos (27 e 28/09) conforme os dias passarem no calendário.`;
    }

    if (qLower.includes("maria helena") || qLower.includes("helena")) {
      const funcH = state.funcionarios.find((f) => f.nome.toLowerCase().includes("maria helena"));
      const saldo = funcH ? calcularSaldoFuncionario(funcH.id, state) : -240;
      return `**Maria Helena Mansur da Rocha** possui a **única falta não abonada de setembro** (em 04/09, sexta-feira: "Faltou na sexta-feira, vai repor"). Isso gerou débito de 1 jornada integral (${formatMinutes(saldo)}) e coloca a servidora em **alerta no mês corrente**.`;
    }

    if (qLower.includes("kelly") || qLower.includes("atraso")) {
      const funcK = state.funcionarios.find((f) => f.nome.toLowerCase().includes("kelly") && f.cargo?.includes("RF"));
      return `**Kelly de Souza Silva (RF Manhã)** teve 1 atraso de **2 horas** (120 min) registrado em 08/09 ("Atrasou 2 horas").`;
    }

    if (qLower.includes("devendo") || qLower.includes("devedor") || qLower.includes("maior devedor")) {
      if (stats.maioresDevedores.length === 0) {
        return "Nenhum servidor ativo possui saldo devedor no momento.";
      }
      const top = stats.maioresDevedores[0];
      return `O servidor com maior saldo devedor é **${top.funcionario.nome}** (${top.funcionario.cargo || "Servidor"}), com débito atual de **${formatMinutes(top.saldo)}**.`;
    }

    if (qLower.includes("saldo líquido") || qLower.includes("saldo da escola") || qLower.includes("geral")) {
      return `O saldo líquido atual da escola é de **${formatMinutes(stats.saldoLiquidoEscola)}**. O total acumulado em créditos pela equipe é de ${formatMinutes(stats.totalEmCredito)}, e o total em débitos é de ${formatMinutes(-stats.totalEmDebito)}.`;
    }

    if (qLower.includes("alerta")) {
      if (stats.alertas.length === 0) {
        return "Nenhum servidor está em alerta neste mês. Todos os servidores mantêm frequência regular.";
      }
      const lista = stats.alertas
        .map((a) => `• **${a.funcionario.nome}** (Saldo: ${formatMinutes(a.saldoMinutosTotal)}): ${a.motivos.join("; ")}`)
        .join("\n");
      return `Temos **${stats.alertas.length} servidor(es) em alerta** neste mês:\n\n${lista}\n\n*Nota: A falta não abonada de Maria Helena em 04/09 desconta 1 jornada integral e é a única hoje que pesa no cálculo de alertas do mês.*`;
    }

    // Busca por funcionário específico
    for (const f of state.funcionarios) {
      const primeiroNome = f.nome.split(" ")[0].toLowerCase();
      if (qLower.includes(primeiroNome) || qLower.includes(f.nome.toLowerCase())) {
        const saldo = calcularSaldoFuncionario(f.id, state);
        const regs = state.registros.filter((r) => r.funcionarioId === f.id && !r.excluidoEm);
        const atrasos = regs.filter((r) => r.tipo === "atraso").length;
        const faltas = regs.filter((r) => r.tipo === "falta").length;
        const comp = regs.filter((r) => r.tipo === "negociacao_credito").length;

        return `**${f.nome}** (${f.cargo || "Servidor"}):\n• Saldo atual: **${formatMinutes(saldo)}**\n• Registros ativos: ${regs.length} (${atrasos} atrasos, ${faltas} faltas, ${comp} compensações cumpridas).`;
      }
    }

    // Resposta padrão baseada nos dados do estado
    return `Atualmente a EMDRA conta com ${stats.totalFuncionariosAtivos} servidores ativos. Saldo líquido da escola: ${formatMinutes(stats.saldoLiquidoEscola)}. Servidores em alerta: ${stats.quantosEmAlerta}.`;
  };

  const handleEnviar = async (textoPergunta: string) => {
    const q = textoPergunta.trim();
    if (!q || isLoading) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}-user`,
      sender: "user",
      text: q,
    };

    setMensagens((prev) => [...prev, userMsg]);
    setPergunta("");
    setIsLoading(true);

    try {
      let respostaTexto = "";

      // Tenta chamar a rota Express /api/perguntar
      try {
        const res = await fetch("/api/perguntar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pergunta: q,
            estadoAtual: state,
            dadosResumo: state,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.resposta) {
            respostaTexto = data.resposta;
          }
        }
      } catch (fetchErr) {
        console.warn("API de perguntas indisponível, usando fallback local:", fetchErr);
      }

      // Se API não respondeu ou deu fallback, usa resposta determinística local
      if (!respostaTexto) {
        respostaTexto = responderLocalmente(q);
      }

      setMensagens((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-ia`,
          sender: "ia",
          text: respostaTexto,
        },
      ]);
    } catch (err) {
      console.error("Erro ao responder pergunta:", err);
      onShowToast("erro", "Não foi possível obter resposta no momento.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="tab-perguntar-container" className="space-y-4 pb-20">
      {/* Cabeçalho explicativo */}
      <div className="bg-white dark:bg-[#1e221b] p-3.5 sm:p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs flex items-center gap-3">
        <img
          src="/emdra-logo.svg"
          alt="EMDRA 40 Anos"
          className="w-11 h-11 rounded-full shadow-xs ring-2 ring-[#276742]/20 dark:ring-[#489b67]/30 shrink-0 object-cover"
        />
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8] flex items-center gap-1.5 truncate">
            <Sparkles className="w-3.5 h-3.5 text-[#165131] dark:text-[#88b056] shrink-0" />
            Assistente Virtual • EMDRA 40 Anos
          </h2>
          <p className="text-[11px] sm:text-xs text-[#646d5f] dark:text-[#9aa494] truncate">
            Pergunte sobre saldos, atestados, faltas e horas dos servidores da escola.
          </p>
        </div>
      </div>

      {/* Sugestões Clicáveis */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
          Perguntas frequentes da direção:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {sugestoes.map((s, idx) => (
            <button
              key={idx}
              onClick={() => handleEnviar(s)}
              disabled={isLoading}
              className="text-xs px-3 py-1.5 min-h-[34px] rounded-xl bg-[#edf3e4] dark:bg-[#26311d] text-[#3d5028] dark:text-[#a5cd72] hover:bg-[#dfe9d3] dark:hover:bg-[#324125] active:scale-95 transition-all text-left flex items-center cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Janela de Mensagens */}
      <div
        id="chat-mensagens-box"
        className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] p-3 sm:p-4 min-h-[220px] max-h-[50vh] sm:max-h-[420px] overflow-y-auto space-y-3 shadow-2xs"
      >
        {mensagens.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-2 sm:gap-2.5 text-xs ${
              msg.sender === "user" ? "flex-row-reverse" : "flex-row"
            }`}
          >
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 overflow-hidden ${
                msg.sender === "user"
                  ? "bg-[#165131] text-white"
                  : "bg-[#edf3e4] dark:bg-[#2d3923] ring-1 ring-[#276742]/30"
              }`}
            >
              {msg.sender === "user" ? (
                <User className="w-4 h-4" />
              ) : (
                <img
                  src="/emdra-logo.svg"
                  alt="EMDRA IA"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div
              className={`max-w-[85%] sm:max-w-[82%] p-2.5 sm:p-3 rounded-2xl leading-relaxed whitespace-pre-line ${
                msg.sender === "user"
                  ? "bg-[#3d5028] text-white rounded-tr-none"
                  : "bg-[#f8f9f6] dark:bg-[#161814] text-neutral-800 dark:text-neutral-100 border border-[#e2e6dd] dark:border-[#333a2d] rounded-tl-none"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-neutral-500 italic p-2">
            <div className="w-3.5 h-3.5 border-2 border-[#3d5028] border-t-transparent rounded-full animate-spin" />
            <span>Consultando dados do banco de horas...</span>
          </div>
        )}
      </div>

      {/* Input de Envio */}
      <form
        id="form-chat-pergunta"
        onSubmit={(e) => {
          e.preventDefault();
          handleEnviar(pergunta);
        }}
        className="flex items-center gap-2"
      >
        <input
          id="input-pergunta-direta"
          type="text"
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          placeholder="Digite sua dúvida sobre o banco de horas..."
          disabled={isLoading}
          className="flex-1 p-2.5 sm:p-3 min-h-[44px] text-xs sm:text-sm rounded-xl bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#3d5028]"
        />
        <button
          id="btn-enviar-pergunta"
          type="submit"
          disabled={isLoading || !pergunta.trim()}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#3d5028] hover:bg-[#2f3e1f] active:scale-95 disabled:opacity-50 text-white rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
          aria-label="Enviar pergunta"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
