import React, { useState } from "react";
import {
  Search,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlertTriangle,
  UserMinus,
  Clock,
  Calendar,
  FileText,
  CheckCircle2,
  ArrowUpDown,
  Filter,
  CalendarDays,
  Pencil,
  FileSpreadsheet,
  X,
  Stethoscope,
  CalendarPlus,
  Plus,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { formatMinutes, formatDateBR } from "../utils/dateUtils";
import { ModalRelatorioMensalLista } from "./ModalRelatorioMensalLista";
import { ModalEditarRegistro } from "./ModalEditarRegistro";
import { ModalLancarFaltaAtraso } from "./ModalLancarFaltaAtraso";
import {
  calcularSaldoFuncionario,
  calcularEfeitoRegistro,
  calcularMetricasMesFuncionario,
  calcularAusenciasFuncionario,
  calcularConsolidadoPorMesEAno,
  encontrarRegistrosRelacionadosAtestado,
  ResumoAusenciasFuncionario,
  FiltroPeriodo,
} from "../utils/calculations";

interface TabEquipeProps {
  state: AppState;
  onExcluirRegistro: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
  onRequestExclusaoForte: (funcionario: Funcionario, totalRegistros: number) => void;
  onAlternarAtivo: (funcionarioId: string) => Promise<boolean>;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onEditarRegistro?: (registroAtualizado: Registro) => Promise<boolean>;
  onNavegarParaRelatorios?: (funcionarioId?: string) => void;
  onSalvarRegistros?: (
    novosRegistros: Registro[],
    novosFuncionarios: Funcionario[]
  ) => Promise<boolean>;
}

type FiltroStatus =
  | "todos"
  | "com_ausencias"
  | "com_atestados"
  | "com_faltas"
  | "devedor"
  | "credito"
  | "emdia";

type CriterioOrdenacao =
  | "nome"
  | "ausencias_desc"
  | "faltas_desc"
  | "atestados_desc"
  | "debito_desc";

export const TabEquipe: React.FC<TabEquipeProps> = ({
  state,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
  onRequestExclusaoForte,
  onAlternarAtivo,
  onShowToast,
  onEditarRegistro,
  onNavegarParaRelatorios,
  onSalvarRegistros,
}) => {
  const [busca, setBusca] = useState<string>("");
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("todos");
  const [criterioOrdenacao, setCriterioOrdenacao] = useState<CriterioOrdenacao>("nome");
  const [funcionarioParaLancamento, setFuncionarioParaLancamento] = useState<Funcionario | null>(null);
  const [filtroPeriodo, setFiltroPeriodo] = useState<FiltroPeriodo>({
    tipo: "todos",
    valor: "todos",
  });
  const [expandedFuncionarioId, setExpandedFuncionarioId] = useState<string | null>(null);
  const [filtroTipoHistorico, setFiltroTipoHistorico] = useState<
    Record<string, "todos" | "ausencias" | "atestados" | "faltas" | "atrasos">
  >({});
  const [showModalRelatorio, setShowModalRelatorio] = useState(false);
  const [mesModalRelatorio, setMesModalRelatorio] = useState<string>("2026-09");
  const [registroParaEdicao, setRegistroParaEdicao] = useState<Registro | null>(null);

  // Estado para exclusão com modal de confirmação e suporte a atestados de múltiplos dias
  const [registroParaExcluir, setRegistroParaExcluir] = useState<{
    registroId: string;
    funcionarioNome: string;
    funcionarioId: string;
    dataBR: string;
    dataISO: string;
    tipoDescricao: string;
    motivo: string;
    registrosRelacionadosIds: string[];
    ehMultiDias: boolean;
  } | null>(null);
  const [apagarTodosDiasAtestado, setApagarTodosDiasAtestado] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const handleAbrirExclusaoRegistro = (reg: Registro, funcionarioNome: string) => {
    const relacionados = encontrarRegistrosRelacionadosAtestado(reg, state.registros);
    const relatedIds = relacionados.map((r) => r.id);

    let tipoDescricao = "Ocorrência";
    if (reg.tipo === "falta") {
      if (reg.observacao?.toLowerCase().includes("tre") || reg.observacao?.toLowerCase().includes("eleitoral")) {
        tipoDescricao = "Folga / Convocação Eleitoral TRE";
      } else if (reg.abonada) {
        tipoDescricao = "Atestado Médico / Falta Abonada";
      } else if (reg.impactoBanco === false) {
        tipoDescricao = "Falta Assumida (Desconto em Folha)";
      } else {
        tipoDescricao = "Falta com Débito no Banco";
      }
    } else if (reg.tipo === "atraso") {
      tipoDescricao = `Atraso (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "saida_antecipada") {
      tipoDescricao = `Saída Antecipada (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "negociacao_credito") {
      tipoDescricao = "Compensação de Crédito";
    }

    setRegistroParaExcluir({
      registroId: reg.id,
      funcionarioNome,
      funcionarioId: reg.funcionarioId,
      dataBR: formatDateBR(reg.data),
      dataISO: reg.data,
      tipoDescricao,
      motivo: reg.observacao || "Sem observação",
      registrosRelacionadosIds: relatedIds,
      ehMultiDias: relatedIds.length > 1,
    });
    setApagarTodosDiasAtestado(relatedIds.length > 1);
  };

  const handleConfirmarExclusao = async () => {
    if (!registroParaExcluir) return;
    setIsDeleting(true);
    try {
      if (registroParaExcluir.ehMultiDias && apagarTodosDiasAtestado && onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote(registroParaExcluir.registrosRelacionadosIds);
      } else if (onExcluirRegistro) {
        await onExcluirRegistro(registroParaExcluir.registroId);
      } else if (onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote([registroParaExcluir.registroId]);
      }
      onShowToast(
        "sucesso",
        `Lançamento de ${registroParaExcluir.tipoDescricao} apagado com sucesso!`
      );
      setRegistroParaExcluir(null);
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao apagar o lançamento.");
    } finally {
      setIsDeleting(false);
    }
  };

  const dadosConsolidados = calcularConsolidadoPorMesEAno(state);
  const funcionariosAtivos = state.funcionarios.filter((f) => f.ativo);

  // Estatísticas rápidas
  let countDevedor = 0;
  let countCredito = 0;
  let countEmDia = 0;
  let countComAusencias = 0;
  let countComAtestados = 0;
  let countComFaltas = 0;

  let totalEquipeAusencias = 0;
  let totalEquipeAtestados = 0;
  let totalEquipeFaltas = 0;

  const dadosFuncionarios = funcionariosAtivos.map((f) => {
    const saldo = calcularSaldoFuncionario(f.id, state);
    if (saldo < 0) countDevedor++;
    else if (saldo > 0) countCredito++;
    else countEmDia++;

    const metricasMes = calcularMetricasMesFuncionario(f, state);
    const resumoAusencias = calcularAusenciasFuncionario(f.id, state, filtroPeriodo);

    if (resumoAusencias.totalAusencias > 0) countComAusencias++;
    if (resumoAusencias.totalAtestados > 0) countComAtestados++;
    if (resumoAusencias.totalFaltas > 0) countComFaltas++;

    totalEquipeAusencias += resumoAusencias.totalAusencias;
    totalEquipeAtestados += resumoAusencias.totalAtestados;
    totalEquipeFaltas += resumoAusencias.totalFaltas;

    return {
      funcionario: f,
      saldo,
      metricasMes,
      resumoAusencias,
    };
  });

  // Filtragem por busca e por status
  const filtrados = dadosFuncionarios
    .filter((item) => {
      const matchBusca =
        !busca.trim() ||
        item.funcionario.nome.toLowerCase().includes(busca.toLowerCase()) ||
        (item.funcionario.bm && item.funcionario.bm.toLowerCase().includes(busca.toLowerCase())) ||
        (item.funcionario.turno && item.funcionario.turno.toLowerCase().includes(busca.toLowerCase())) ||
        (item.funcionario.cargo && item.funcionario.cargo.toLowerCase().includes(busca.toLowerCase())) ||
        (item.funcionario.lotacao && item.funcionario.lotacao.toLowerCase().includes(busca.toLowerCase()));

      if (!matchBusca) return false;

      if (filtroStatus === "com_ausencias") return item.resumoAusencias.totalAusencias > 0;
      if (filtroStatus === "com_atestados") return item.resumoAusencias.totalAtestados > 0;
      if (filtroStatus === "com_faltas") return item.resumoAusencias.totalFaltas > 0;
      if (filtroStatus === "devedor") return item.saldo < 0;
      if (filtroStatus === "credito") return item.saldo > 0;
      if (filtroStatus === "emdia") return item.saldo === 0;
      return true;
    })
    .sort((a, b) => {
      if (criterioOrdenacao === "ausencias_desc") {
        return b.resumoAusencias.totalAusencias - a.resumoAusencias.totalAusencias || b.resumoAusencias.totalFaltas - a.resumoAusencias.totalFaltas;
      }
      if (criterioOrdenacao === "faltas_desc") {
        return b.resumoAusencias.totalFaltas - a.resumoAusencias.totalFaltas || b.resumoAusencias.totalAusencias - a.resumoAusencias.totalAusencias;
      }
      if (criterioOrdenacao === "atestados_desc") {
        return b.resumoAusencias.totalAtestados - a.resumoAusencias.totalAtestados || b.resumoAusencias.totalAusencias - a.resumoAusencias.totalAusencias;
      }
      if (criterioOrdenacao === "debito_desc") {
        return a.saldo - b.saldo; // mais negativos primeiro
      }
      return a.funcionario.nome.localeCompare(b.funcionario.nome);
    });

  const toggleExpand = (id: string) => {
    setExpandedFuncionarioId((prev) => (prev === id ? null : id));
  };

  const getFiltroHistoricoFuncionario = (id: string) => {
    return filtroTipoHistorico[id] || "todos";
  };

  const setFiltroHistoricoFuncionario = (id: string, tipo: "todos" | "ausencias" | "atestados" | "faltas" | "atrasos") => {
    setFiltroTipoHistorico((prev) => ({ ...prev, [id]: tipo }));
  };

  return (
    <div id="tab-equipe-container" className="space-y-3 sm:space-y-4 pb-20">
      {/* Indicadores Resumo de Frequência & Ausências da Equipe */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-white dark:bg-[#1e221b] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] text-center shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block">
            Servidores Ativos
          </span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
            {funcionariosAtivos.length}
          </p>
          <span className="text-[10px] text-neutral-400">cadastrados</span>
        </div>

        <div className="bg-white dark:bg-[#1e221b] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] text-center shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-neutral-700 dark:text-neutral-300 block">
            Total Ausências
          </span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-neutral-800 dark:text-neutral-100">
            {totalEquipeAusencias}
          </p>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400">dias registrados</span>
        </div>

        <div className="bg-white dark:bg-[#1e221b] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#c4e4c4]/60 dark:border-[#2b4f31] text-center shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-[#2e7d32] dark:text-[#7ad48f] block">
            Atestados (Abonadas)
          </span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-[#2e7d32] dark:text-[#7ad48f]">
            {totalEquipeAtestados}
          </p>
          <span className="text-[10px] text-[#2e7d32]/80 dark:text-[#7ad48f]/80">justificados</span>
        </div>

        <div className="bg-white dark:bg-[#1e221b] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#f7cbbe]/60 dark:border-[#5b2a1f] text-center shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-[#b84a28] dark:text-[#f0896e] block">
            Faltas Não Abonadas
          </span>
          <p className="text-xl sm:text-2xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
            {totalEquipeFaltas}
          </p>
          <span className="text-[10px] text-[#b84a28]/80 dark:text-[#f0896e]/80">geram débito</span>
        </div>
      </div>

      {/* Busca, Ordenação e Filtros */}
      <div className="space-y-2 bg-white dark:bg-[#1e221b] p-3 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              id="input-busca-equipe"
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, BM, cargo ou lotação..."
              className="w-full pl-9 pr-3 py-2 min-h-[40px] text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#3d5028]"
            />
          </div>

          {/* Seletor de Período (Mês e Ano) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <CalendarDays className="w-3.5 h-3.5 text-neutral-400" />
            <select
              id="select-periodo-equipe"
              value={
                filtroPeriodo.tipo === "mes"
                  ? filtroPeriodo.valor
                  : filtroPeriodo.tipo === "ano"
                  ? `ano-${filtroPeriodo.valor}`
                  : "todos"
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === "todos") {
                  setFiltroPeriodo({ tipo: "todos", valor: "todos" });
                } else if (val.startsWith("ano-")) {
                  setFiltroPeriodo({ tipo: "ano", valor: val.replace("ano-", "") });
                } else {
                  setFiltroPeriodo({ tipo: "mes", valor: val });
                }
              }}
              className="py-2 px-2.5 min-h-[40px] text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#3d5028] cursor-pointer"
            >
              <optgroup label="Visão Geral">
                <option value="todos">Período: Todo o Histórico</option>
              </optgroup>
              <optgroup label="Por Ano Completo">
                {dadosConsolidados.anosDisponiveis.map((ano) => (
                  <option key={`ano-eq-${ano}`} value={`ano-${ano}`}>
                    Ano {ano} Completo
                  </option>
                ))}
              </optgroup>
              <optgroup label="Por Mês Individual">
                {dadosConsolidados.consolidadoMeses.map((m) => (
                  <option key={`mes-eq-${m.monthKey}`} value={m.monthKey}>
                    Mês: {m.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Seletor de Ordenação */}
          <div className="flex items-center gap-1.5 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400" />
            <select
              id="select-ordenacao-equipe"
              value={criterioOrdenacao}
              onChange={(e) => setCriterioOrdenacao(e.target.value as CriterioOrdenacao)}
              className="py-2 px-2.5 min-h-[40px] text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#3d5028] cursor-pointer"
            >
              <option value="nome">Ordenar por: Nome (A-Z)</option>
              <option value="ausencias_desc">Mais Ausências (no período)</option>
              <option value="faltas_desc">Mais Faltas (no período)</option>
              <option value="atestados_desc">Mais Atestados (no período)</option>
              <option value="debito_desc">Maior Saldo Devedor</option>
            </select>
          </div>
        </div>

        {/* Chips de filtro rápido */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 text-xs touch-pan-x no-scrollbar">
          <button
            onClick={() => setFiltroStatus("todos")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center shrink-0 ${
              filtroStatus === "todos"
                ? "bg-[#3d5028] text-white font-bold"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-600 dark:text-neutral-300 border border-[#e2e6dd] dark:border-[#333a2d]"
            }`}
          >
            Todos ({funcionariosAtivos.length})
          </button>

          <button
            onClick={() => setFiltroStatus("com_ausencias")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 ${
              filtroStatus === "com_ausencias"
                ? "bg-neutral-800 text-white font-bold dark:bg-neutral-200 dark:text-neutral-900"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 border border-[#e2e6dd] dark:border-[#333a2d]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Com Ausências ({countComAusencias})
          </button>

          <button
            onClick={() => setFiltroStatus("com_atestados")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 ${
              filtroStatus === "com_atestados"
                ? "bg-[#2e7d32] text-white font-bold"
                : "bg-emerald-50 dark:bg-[#19311e]/60 text-[#2e7d32] dark:text-[#7ad48f] border border-[#c4e4c4] dark:border-[#2b4f31]"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Com Atestados ({countComAtestados})
          </button>

          <button
            onClick={() => setFiltroStatus("com_faltas")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 ${
              filtroStatus === "com_faltas"
                ? "bg-[#b84a28] text-white font-bold"
                : "bg-[#fdeee9] dark:bg-[#381c16]/60 text-[#b84a28] dark:text-[#f0896e] border border-[#f7cbbe] dark:border-[#5b2a1f]"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Com Faltas ({countComFaltas})
          </button>

          <button
            onClick={() => setFiltroStatus("devedor")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center shrink-0 ${
              filtroStatus === "devedor"
                ? "bg-[#b84a28] text-white font-bold"
                : "bg-neutral-100 dark:bg-[#252b21] text-[#b84a28] dark:text-[#f0896e] border border-[#ecc5b6] dark:border-[#5a2e21]"
            }`}
          >
            Devedores ({countDevedor})
          </button>

          <button
            onClick={() => setFiltroStatus("credito")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center shrink-0 ${
              filtroStatus === "credito"
                ? "bg-[#2e7d32] text-white font-bold"
                : "bg-neutral-100 dark:bg-[#252b21] text-[#2e7d32] dark:text-[#7ad48f] border border-[#c4e4c4] dark:border-[#2b4f31]"
            }`}
          >
            Com Crédito ({countCredito})
          </button>

          <button
            onClick={() => setFiltroStatus("emdia")}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center shrink-0 ${
              filtroStatus === "emdia"
                ? "bg-neutral-700 text-white font-bold"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-600 dark:text-neutral-400 border border-[#e2e6dd] dark:border-[#333a2d]"
            }`}
          >
            Em dia ({countEmDia})
          </button>
        </div>
      </div>

      {/* Barra de Ações da Equipe: Exportação do Relatório Mensal em Lista Simples */}
      <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
        <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
          Exibindo <strong>{filtrados.length}</strong> de {funcionariosAtivos.length} servidores
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          {onNavegarParaRelatorios && (
            <button
              id="btn-abrir-aba-relatorios"
              type="button"
              onClick={() => onNavegarParaRelatorios()}
              className="py-1.5 px-3 min-h-[36px] rounded-xl text-xs font-bold bg-[#3d5028] hover:bg-[#2f3e1f] text-white shadow-2xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              title="Abre a nova aba de Geração de Relatórios com espelhos individuais (mensal e anual) e consolidados coletivos (mensal e anual)"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Gerador de Relatórios (Individual & Coletivo)</span>
            </button>
          )}

          <button
            id="btn-exportar-relatorio-equipe-lista"
            type="button"
            onClick={() => {
              const mesAlvo = filtroPeriodo.tipo === "mes" ? filtroPeriodo.valor : "2026-09";
              setMesModalRelatorio(mesAlvo);
              setShowModalRelatorio(true);
            }}
            className="py-1.5 px-3 min-h-[36px] rounded-xl text-xs font-bold bg-[#f1f3ed] dark:bg-[#272d25] hover:bg-[#e2e6dd] dark:hover:bg-[#333a2d] text-[#242921] dark:text-[#eaece8] border border-[#ccd8bf] dark:border-[#3b4437] shadow-2xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            title="Exportar relatório em formato de lista simples com faltas, atrasos e banco de horas de todos os servidores"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Lista Rápida (Mês)</span>
          </button>
        </div>
      </div>

      {/* Dica de Lançamento Rápido ao Clicar no Nome */}
      <div className="bg-[#f0f5eb] dark:bg-[#20271b] border border-[#c9dac0] dark:border-[#38482f] p-2.5 sm:p-3 rounded-2xl flex items-center justify-between gap-2 text-xs text-[#2c401c] dark:text-[#a1cb87] shadow-2xs">
        <div className="flex items-center gap-2">
          <CalendarPlus className="w-4 h-4 shrink-0 text-[#3d5028] dark:text-[#88b056]" />
          <span>
            <strong>Lançamento Direto:</strong> Clique sobre o <strong>nome</strong> do servidor ou no botão <strong>+ Falta / Atraso</strong> para registrar ocorrências imediatamente.
          </span>
        </div>
      </div>

      {/* Lista de Cards de Funcionários */}
      <div id="lista-funcionarios-cards" className="space-y-3">
        {filtrados.length === 0 ? (
          <div className="bg-white dark:bg-[#1e221b] p-8 text-center rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] text-neutral-500 dark:text-neutral-400 text-xs">
            Nenhum servidor encontrado para a busca ou filtro selecionado.
          </div>
        ) : (
          filtrados.map(({ funcionario: f, saldo, metricasMes, resumoAusencias }) => {
            const isExpanded = expandedFuncionarioId === f.id;
            const filtroHistorico = getFiltroHistoricoFuncionario(f.id);

            // Histórico completo deste funcionário (mais recentes primeiro)
            const todosRegistrosPessoa = state.registros
              .filter((r) => r.funcionarioId === f.id && !r.excluidoEm)
              .sort((a, b) => b.data.localeCompare(a.data));

            // Filtro aplicado dentro do histórico deste servidor
            const registrosExibidos = todosRegistrosPessoa.filter((r) => {
              if (filtroHistorico === "ausencias") return r.tipo === "falta";
              if (filtroHistorico === "atestados") return r.tipo === "falta" && r.abonada === true;
              if (filtroHistorico === "faltas") return r.tipo === "falta" && r.abonada !== true;
              if (filtroHistorico === "atrasos") return r.tipo === "atraso" || r.tipo === "saida_antecipada";
              return true;
            });

            // Total de registros históricos vinculados (para exclusão forte)
            const totalRegistrosHistorico = state.registros.filter((r) => r.funcionarioId === f.id).length;

            return (
              <div
                key={f.id}
                id={`card-funcionario-${f.id}`}
                className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs overflow-hidden transition-all"
              >
                {/* Cabeçalho do Card (clique para expandir) */}
                <div
                  onClick={() => toggleExpand(f.id)}
                  className="p-4 cursor-pointer hover:bg-neutral-50/70 dark:hover:bg-[#262c22]/50 transition-colors"
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 pr-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Nome do Servidor com clique para abrir modal de lançamento */}
                        <button
                          type="button"
                          id={`btn-nome-funcionario-${f.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFuncionarioParaLancamento(f);
                          }}
                          className="group/btn text-left inline-flex items-center gap-1.5 cursor-pointer font-bold text-sm text-[#242921] dark:text-[#eaece8] hover:text-[#3d5028] dark:hover:text-[#88b056] transition-colors"
                          title="Clique no nome para lançar faltas, atestados ou atrasos para este servidor"
                        >
                          <span className="underline decoration-dotted decoration-neutral-400 group-hover/btn:decoration-[#3d5028] dark:group-hover/btn:decoration-[#88b056] underline-offset-2">
                            {f.nome}
                          </span>
                          <span className="text-[10px] py-0.5 px-1.5 rounded-md bg-[#3d5028]/10 dark:bg-[#88b056]/20 text-[#3d5028] dark:text-[#88b056] font-semibold opacity-90 group-hover/btn:opacity-100 flex items-center gap-0.5 transition-opacity">
                            <CalendarPlus className="w-3 h-3" />
                            <span>Lançar</span>
                          </span>
                        </button>

                        {/* Botão rápido visível de atalho */}
                        <button
                          type="button"
                          id={`btn-lancar-rapido-${f.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFuncionarioParaLancamento(f);
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                          title="Lançar falta, atestado ou atraso para este servidor"
                        >
                          <Plus className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>+ Falta / Atraso</span>
                        </button>
                        {f.bm && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 rounded font-mono font-medium">
                            BM: {f.bm}
                          </span>
                        )}
                        {f.turno && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            f.turno === "Manhã" ? "bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300" :
                            f.turno === "Tarde" ? "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300" :
                            f.turno === "Noite" ? "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300" :
                            f.turno === "Integral" ? "bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300" :
                            "bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-300"
                          }`}>
                            {f.turno}
                          </span>
                        )}
                        {f.lotacao && f.lotacao !== "EMDRA" && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 rounded font-medium">
                            {f.lotacao}
                          </span>
                        )}
                        {metricasMes.atrasosMes >= 3 && (
                          <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 rounded font-medium">
                            {metricasMes.atrasosMes} atrasos no mês
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#646d5f] dark:text-[#9aa494] mt-0.5">
                        {f.cargo || "Servidor"}
                        {f.jornadaMin ? ` • Jornada: ${f.jornadaMin / 60}h/dia` : ` • Jornada Padrão (${state.meta.jornadaPadraoMin / 60}h)`}
                      </p>
                    </div>

                    {/* Pill Colorido de Saldo e Botão de Expandir */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div
                        id={`pill-saldo-${f.id}`}
                        className={`px-3 py-1.5 rounded-full font-mono text-xs font-bold whitespace-nowrap shadow-2xs ${
                          saldo > 0
                            ? "bg-[#eaf6ea] dark:bg-[#19311e] text-[#1d6e2e] dark:text-[#7ad48f] border border-[#c4e4c4] dark:border-[#2b4f31]"
                            : saldo < 0
                            ? "bg-[#fdeee9] dark:bg-[#381c16] text-[#b83d1c] dark:text-[#f0896e] border border-[#f7cbbe] dark:border-[#5b2a1f]"
                            : "bg-[#eef1ed] dark:bg-[#272d25] text-[#535d51] dark:text-[#a8b3a4] border border-[#d4ded3] dark:border-[#3b4437]"
                        }`}
                      >
                        {formatMinutes(saldo)}
                      </div>

                      <button
                        className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                        aria-label={isExpanded ? "Recolher detalhes" : "Expandir detalhes"}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Badges de Ausências, Atestados e Faltas (Visíveis sem precisar expandir) */}
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mt-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
                    <div
                      className={`px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1 transition-all ${
                        resumoAusencias.totalAusencias > 0
                          ? "bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 font-bold"
                          : "bg-neutral-50 dark:bg-neutral-800/40 text-neutral-400 dark:text-neutral-500 font-normal"
                      }`}
                      title="Total de ausências da pessoa (atestados médicos + faltas)"
                    >
                      <FileText className="w-3 h-3 shrink-0" />
                      <span>Ausências:</span>
                      <span className="font-mono">{resumoAusencias.totalAusencias}</span>
                    </div>

                    <div
                      className={`px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1 transition-all ${
                        resumoAusencias.totalAtestados > 0
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-semibold"
                          : "bg-neutral-50 dark:bg-neutral-800/40 text-neutral-400 dark:text-neutral-500 font-normal"
                      }`}
                      title="Faltas abonadas por atestado médico ou licença legal"
                    >
                      <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Atestados:</span>
                      <span className="font-mono">{resumoAusencias.totalAtestados}</span>
                    </div>

                    <div
                      className={`px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1 transition-all ${
                        resumoAusencias.totalFaltas > 0
                          ? "bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/60 font-bold"
                          : "bg-neutral-50 dark:bg-neutral-800/40 text-neutral-400 dark:text-neutral-500 font-normal"
                      }`}
                      title="Faltas não abonadas com débito no banco de horas"
                    >
                      <AlertTriangle className="w-3 h-3 shrink-0 text-red-600 dark:text-red-400" />
                      <span>Faltas:</span>
                      <span className="font-mono">{resumoAusencias.totalFaltas}</span>
                    </div>

                    {resumoAusencias.totalAtrasos > 0 && (
                      <div
                        className="px-2 py-0.5 rounded-md text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 flex items-center gap-1"
                        title="Atrasos registrados"
                      >
                        <Clock className="w-3 h-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>Atrasos:</span>
                        <span className="font-mono">{resumoAusencias.totalAtrasos}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ficha Expandida Detalhada */}
                {isExpanded && (
                  <div
                    id={`expanded-ficha-${f.id}`}
                    className="border-t border-[#e2e6dd] dark:border-[#333a2d] bg-[#fcfdfb] dark:bg-[#181a15] p-4 space-y-4 animate-in fade-in duration-150"
                  >
                    {/* Painel Detalhado de Ausências & Frequência */}
                    <div className="bg-white dark:bg-[#1e221b] p-3.5 sm:p-4 rounded-xl border border-[#ccd8bf] dark:border-[#384433] space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-neutral-100 dark:border-neutral-800">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
                          Quadro de Frequência & Ausências de {f.nome.split(" ")[0]}
                        </h4>
                        <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                          {f.cargo || "Servidor"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {/* Bloco 1: Total Geral Acumulado */}
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-700/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-800 dark:text-neutral-200">
                              Histórico Geral Acumulado
                            </span>
                            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                              Todo o Período
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-center pt-1">
                            <div className="p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-neutral-200/70 dark:border-neutral-800">
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block font-medium">
                                Total Ausências
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-neutral-900 dark:text-neutral-100">
                                {resumoAusencias.totalAusencias}
                              </span>
                              <span className="text-[9px] text-neutral-400 block">dias</span>
                            </div>

                            <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40">
                              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 block font-medium">
                                Atestados
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300">
                                {resumoAusencias.totalAtestados}
                              </span>
                              <span className="text-[9px] text-emerald-600/80 dark:text-emerald-400 block">abonadas</span>
                            </div>

                            <div className="p-2 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200/60 dark:border-red-800/40">
                              <span className="text-[10px] text-red-800 dark:text-red-300 block font-medium">
                                Faltas
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-red-700 dark:text-red-300">
                                {resumoAusencias.totalFaltas}
                              </span>
                              <span className="text-[9px] text-red-600/80 dark:text-red-400 block">com débito</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400 pt-1 border-t border-neutral-200/50 dark:border-neutral-700/50">
                            <span>Atrasos registrados: <strong className="font-mono">{resumoAusencias.totalAtrasos}</strong></span>
                            <span>Compensações: <strong className="font-mono text-emerald-600">+{resumoAusencias.totalCompensacoes}</strong></span>
                          </div>
                        </div>

                        {/* Bloco 2: Período Selecionado */}
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-700/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-800 dark:text-neutral-200">
                              Período: {resumoAusencias.rotuloPeriodo}
                            </span>
                            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[#3d5028]/15 text-[#3d5028] dark:text-[#88b056] font-bold">
                              {filtroPeriodo.tipo === "mes" ? "Mês Filtrado" : filtroPeriodo.tipo === "ano" ? "Ano Filtrado" : "Geral"}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-center pt-1">
                            <div className="p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-neutral-200/70 dark:border-neutral-800">
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block font-medium">
                                Ausências
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-neutral-900 dark:text-neutral-100">
                                {resumoAusencias.totalAusencias}
                              </span>
                              <span className="text-[9px] text-neutral-400 block">dias</span>
                            </div>

                            <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40">
                              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 block font-medium">
                                Atestados
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300">
                                {resumoAusencias.totalAtestados}
                              </span>
                              <span className="text-[9px] text-emerald-600/80 dark:text-emerald-400 block">abonadas</span>
                            </div>

                            <div className="p-2 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200/60 dark:border-red-800/40">
                              <span className="text-[10px] text-red-800 dark:text-red-300 block font-medium">
                                Faltas
                              </span>
                              <span className="text-base sm:text-lg font-bold font-mono text-red-700 dark:text-red-300">
                                {resumoAusencias.totalFaltas}
                              </span>
                              <span className="text-[9px] text-red-600/80 dark:text-red-400 block">não abonadas</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400 pt-1 border-t border-neutral-200/50 dark:border-neutral-700/50">
                            <span>Atrasos no período: <strong className="font-mono">{resumoAusencias.totalAtrasos}</strong></span>
                            <span>
                              Saldo do mês atual:{" "}
                              <strong className={`font-mono ${metricasMes.saldoMes < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                                {formatMinutes(metricasMes.saldoMes)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Tabela de Ausências Mês a Mês do Servidor */}
                      {resumoAusencias.mesesDiscriminados && resumoAusencias.mesesDiscriminados.length > 0 && (
                        <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-700/70 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#165131] dark:text-[#7ad48f]" />
                              Histórico Discriminado Mês a Mês ({f.nome.split(" ")[0]})
                            </span>
                            <span className="text-[10px] text-neutral-400 font-mono">
                              {resumoAusencias.mesesDiscriminados.length} {resumoAusencias.mesesDiscriminados.length === 1 ? "mês registrado" : "meses registrados"}
                            </span>
                          </div>

                          <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                            <table className="w-full text-left text-[11px]">
                              <thead className="bg-neutral-100/70 dark:bg-[#252b21] text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300">
                                <tr>
                                  <th className="py-2 px-2.5">Mês / Ano</th>
                                  <th className="py-2 px-2 text-center">Total Ausências</th>
                                  <th className="py-2 px-2 text-center text-emerald-700 dark:text-emerald-400">Atestados</th>
                                  <th className="py-2 px-2 text-center text-red-700 dark:text-red-400">Faltas c/ Débito</th>
                                  <th className="py-2 px-2 text-center">Atrasos</th>
                                  <th className="py-2 px-2.5 text-right">Saldo Líquido</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                                {resumoAusencias.mesesDiscriminados.map((itemMes) => (
                                  <tr key={`mes-servidor-${f.id}-${itemMes.monthKey}`} className="hover:bg-neutral-50/50 dark:hover:bg-[#252b21]/40 transition-colors">
                                    <td className="py-2 px-2.5 font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                                      {itemMes.label}
                                    </td>
                                    <td className="py-2 px-2 text-center font-mono font-bold text-neutral-900 dark:text-neutral-100">
                                      {itemMes.totalAusencias}
                                    </td>
                                    <td className="py-2 px-2 text-center font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                      {itemMes.atestados}
                                    </td>
                                    <td className="py-2 px-2 text-center font-mono font-semibold text-red-700 dark:text-red-400">
                                      {itemMes.faltas}
                                    </td>
                                    <td className="py-2 px-2 text-center font-mono text-neutral-600 dark:text-neutral-400">
                                      {itemMes.atrasos}
                                    </td>
                                    <td className={`py-2 px-2.5 text-right font-mono font-bold whitespace-nowrap ${
                                      itemMes.saldoMin >= 0 ? "text-[#2e7d32] dark:text-[#7ad48f]" : "text-[#b84a28] dark:text-[#f0896e]"
                                    }`}>
                                      {formatMinutes(itemMes.saldoMin)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Histórico Completo de Registros com Filtro Interativo */}
                    <div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-2.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                          <span>Histórico de Registros ({todosRegistrosPessoa.length})</span>
                        </h4>

                        {/* Filtros no Histórico do Servidor */}
                        <div className="flex items-center gap-1 overflow-x-auto text-[11px] no-scrollbar">
                          <button
                            type="button"
                            onClick={() => setFiltroHistoricoFuncionario(f.id, "todos")}
                            className={`px-2 py-0.5 rounded font-medium transition-colors ${
                              filtroHistorico === "todos"
                                ? "bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900"
                                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                            }`}
                          >
                            Todos ({todosRegistrosPessoa.length})
                          </button>

                          <button
                            type="button"
                            onClick={() => setFiltroHistoricoFuncionario(f.id, "ausencias")}
                            className={`px-2 py-0.5 rounded font-medium transition-colors ${
                              filtroHistorico === "ausencias"
                                ? "bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900"
                                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                            }`}
                          >
                            Ausências ({resumoAusencias.totalAusencias})
                          </button>

                          <button
                            type="button"
                            onClick={() => setFiltroHistoricoFuncionario(f.id, "atestados")}
                            className={`px-2 py-0.5 rounded font-medium transition-colors ${
                              filtroHistorico === "atestados"
                                ? "bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950 font-bold"
                                : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            Atestados ({resumoAusencias.totalAtestados})
                          </button>

                          <button
                            type="button"
                            onClick={() => setFiltroHistoricoFuncionario(f.id, "faltas")}
                            className={`px-2 py-0.5 rounded font-medium transition-colors ${
                              filtroHistorico === "faltas"
                                ? "bg-red-700 text-white dark:bg-red-400 dark:text-red-950 font-bold"
                                : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                            }`}
                          >
                            Faltas ({resumoAusencias.totalFaltas})
                          </button>

                          <button
                            type="button"
                            onClick={() => setFiltroHistoricoFuncionario(f.id, "atrasos")}
                            className={`px-2 py-0.5 rounded font-medium transition-colors ${
                              filtroHistorico === "atrasos"
                                ? "bg-amber-700 text-white dark:bg-amber-400 dark:text-amber-950 font-bold"
                                : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            Atrasos ({resumoAusencias.totalAtrasos})
                          </button>
                        </div>
                      </div>

                      {registrosExibidos.length === 0 ? (
                        <p className="text-xs text-neutral-500 italic py-3 text-center bg-white dark:bg-[#1e221b] rounded-xl border border-[#e2e6dd] dark:border-[#333a2d]">
                          Nenhum registro encontrado para o filtro selecionado.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {registrosExibidos.map((reg) => {
                            const efeito = calcularEfeitoRegistro(
                              reg,
                              f,
                              state.meta.jornadaPadraoMin
                            );

                            return (
                              <div
                                key={reg.id}
                                id={`registro-item-${reg.id}`}
                                className="flex items-center justify-between p-2.5 bg-white dark:bg-[#1e221b] rounded-xl border border-[#e2e6dd] dark:border-[#333a2d] text-xs shadow-2xs"
                              >
                                <div className="space-y-0.5 flex-1 pr-2">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-bold text-neutral-700 dark:text-neutral-300">
                                      {formatDateBR(reg.data)}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.2 rounded text-[10px] font-medium uppercase ${
                                        reg.tipo === "atraso"
                                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                          : reg.tipo === "saida_antecipada"
                                          ? "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300"
                                          : reg.tipo === "falta"
                                          ? reg.abonada
                                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold"
                                            : "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 font-bold"
                                          : reg.tipo === "negociacao_credito"
                                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                          : "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                                      }`}
                                    >
                                      {reg.tipo === "falta"
                                        ? reg.abonada
                                          ? "Atestado / Falta Abonada"
                                          : reg.impactoBanco === false
                                          ? "Falta Assumida (Desconto)"
                                          : "Falta (Banco de Horas)"
                                        : reg.tipo.replace("_", " ")}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 line-clamp-1">
                                    {reg.observacao || "(Sem observação informada)"}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`font-mono font-bold text-xs ${
                                      efeito > 0
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : efeito < 0
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-neutral-500 dark:text-neutral-400"
                                    }`}
                                  >
                                    {formatMinutes(efeito)}
                                  </span>

                                  {/* Botão de Editar Registro Individual */}
                                  <button
                                    id={`btn-editar-reg-${reg.id}`}
                                    type="button"
                                    onClick={() => setRegistroParaEdicao(reg)}
                                    className="p-1.5 text-neutral-400 hover:text-[#165131] dark:hover:text-[#7ad48f] hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-md transition-colors cursor-pointer"
                                    title="Editar este registro"
                                    aria-label="Editar registro"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Botão de Excluir Registro Individual (Soft Delete) */}
                                  <button
                                    id={`btn-excluir-reg-${reg.id}`}
                                    onClick={() => handleAbrirExclusaoRegistro(reg, f.nome)}
                                    className="p-1.5 text-neutral-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                                    title="Remover este registro"
                                    aria-label="Excluir registro"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Ações do Servidor: Lançar Falta/Atraso e Gerar Relatório / Espelho Oficial */}
                    <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        id={`btn-lancar-ocorrencia-expandido-${f.id}`}
                        onClick={() => setFuncionarioParaLancamento(f)}
                        className="w-full py-2.5 px-3 min-h-[38px] text-xs font-bold text-white bg-[#3d5028] hover:bg-[#2d3c1d] dark:bg-[#88b056] dark:text-[#181a15] dark:hover:bg-[#779c4a] rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                        title="Lançar falta ou atraso para este servidor"
                      >
                        <CalendarPlus className="w-4 h-4 shrink-0" />
                        <span>Lançar Falta ou Atraso</span>
                      </button>

                      {onNavegarParaRelatorios && (
                        <button
                          type="button"
                          onClick={() => onNavegarParaRelatorios(f.id)}
                          className="w-full py-2 px-3 min-h-[38px] text-xs font-bold text-[#3d5028] dark:text-[#88b056] bg-[#edf3e4] dark:bg-[#29341e] hover:bg-[#ccd8bf] dark:hover:bg-[#425232] rounded-xl border border-[#ccd8bf] dark:border-[#425232] flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          <span>Gerar Espelho / Relatório</span>
                        </button>
                      )}
                    </div>

                    {/* Ação Crítica: Botão de Exclusão Forte do Funcionário */}
                    <div className="pt-3 border-t border-[#e2e6dd] dark:border-[#333a2d] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onAlternarAtivo(f.id)}
                        className="py-2 px-3 min-h-[40px] text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white bg-neutral-100 dark:bg-neutral-800/80 sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <UserMinus className="w-4 h-4 shrink-0" />
                        Marcar como Inativo
                      </button>

                      <button
                        id={`btn-exclusao-forte-${f.id}`}
                        type="button"
                        onClick={() => onRequestExclusaoForte(f, totalRegistrosHistorico)}
                        className="py-2 px-3 min-h-[40px] text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-900/60 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        title="Excluir servidor e todos os seus registros permanentemente"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        Exclusão Forte (destrutiva)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal de Exportação do Relatório Mensal em Lista Simples */}
      <ModalRelatorioMensalLista
        state={state}
        isOpen={showModalRelatorio}
        mesInicial={mesModalRelatorio}
        onClose={() => setShowModalRelatorio(false)}
        onShowToast={onShowToast}
      />

      {/* Modal de Edição de Registro do Histórico */}
      <ModalEditarRegistro
        isOpen={registroParaEdicao !== null}
        onClose={() => setRegistroParaEdicao(null)}
        registro={registroParaEdicao}
        funcionarios={state.funcionarios}
        jornadaPadraoMin={state.meta?.jornadaPadraoMin || 240}
        onSalvar={async (regAtualizado) => {
          if (onEditarRegistro) {
            return await onEditarRegistro(regAtualizado);
          }
          return false;
        }}
      />

      {/* Modal de Confirmação para Apagar Falta / Atestado do Histórico */}
      {registroParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95 space-y-4">
            <button
              onClick={() => setRegistroParaExcluir(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl cursor-pointer"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-3">
              <div className="p-2.5 sm:p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold font-serif leading-snug">
                  Apagar {registroParaExcluir.tipoDescricao}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 mt-0.5">
                  Deseja realmente cancelar este lançamento de <strong>{registroParaExcluir.funcionarioNome}</strong>?
                </p>
              </div>
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-[#252b21] rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs space-y-1.5">
              <p>
                <strong>Data de Referência:</strong> {registroParaExcluir.dataBR}
              </p>
              <p>
                <strong>Motivo / Observação:</strong> {registroParaExcluir.motivo || "Sem observação"}
              </p>
              <p className="text-[11px] text-neutral-500">
                💡 O banco de horas e o registro de frequência do servidor serão recalculados imediatamente.
              </p>
            </div>

            {registroParaExcluir.ehMultiDias && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                <span className="font-bold text-amber-900 dark:text-amber-200 block">
                  Atestado com múltiplos dias detectado:
                </span>
                <p className="text-amber-800 dark:text-amber-300">
                  Este lançamento faz parte de um período com {registroParaExcluir.registrosRelacionadosIds.length} dias cadastrados.
                </p>
                <div className="space-y-1 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusaoEquipe"
                      checked={apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(true)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar todo o período deste atestado ({registroParaExcluir.registrosRelacionadosIds.length} dias)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusaoEquipe"
                      checked={!apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(false)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar apenas o registro deste dia ({registroParaExcluir.dataBR})</span>
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setRegistroParaExcluir(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmarExclusao}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? "Apagando..." : "Sim, Apagar Lançamento"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Lançamento Rápido de Falta, Atestado ou Atraso */}
      {funcionarioParaLancamento && (
        <ModalLancarFaltaAtraso
          isOpen={!!funcionarioParaLancamento}
          onClose={() => setFuncionarioParaLancamento(null)}
          funcionario={funcionarioParaLancamento}
          todosFuncionarios={state.funcionarios}
          jornadaPadraoMin={state.meta.jornadaPadraoMin}
          onSalvarRegistros={onSalvarRegistros || (async () => false)}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
