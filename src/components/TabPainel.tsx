import React, { useState, useMemo } from "react";
import {
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Download,
  Printer,
  Users,
  Clock,
  CheckCircle2,
  BarChart2,
  PieChart,
  FileText,
  CalendarX,
  Calendar,
  Filter,
  CalendarDays,
  CalendarCheck,
  Layers,
  ChevronRight,
  X,
  Stethoscope,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppState, EventoEscolar, Funcionario } from "../types";
import {
  formatMinutes,
  formatMonthName,
  formatMonthYearFull,
  getCurrentMonthKey,
} from "../utils/dateUtils";
import {
  calcularEstatisticasGerais,
  calcularHistorico6Meses,
  calcularDistribuicaoPorTipo,
  calcularAusenciasFuncionario,
  calcularConsolidadoPorMesEAno,
  FiltroPeriodo,
} from "../utils/calculations";
import { exportRelatorioPDF } from "../utils/pdfExport";
import { TabelaPericiaMedica } from "./TabelaPericiaMedica";
import { calcularTabelaPericiaMedica } from "../utils/periciaCalculations";
import { TabelaSabadosEventos } from "./TabelaSabadosEventos";
import { calcularEstatisticasSabadosEventos } from "../utils/sabadosCalculations";
import { GraficoFaltasRecharts } from "./GraficoFaltasRecharts";
import { GraficoHorasExtrasFaltasRecharts } from "./GraficoHorasExtrasFaltasRecharts";
import { TabelaHistoricoAtrasos } from "./TabelaHistoricoAtrasos";
import { ModalRelatorioMensalLista } from "./ModalRelatorioMensalLista";
import { PainelAusentesHoje } from "./PainelAusentesHoje";
import { calcularAusentesDoDia } from "../utils/ausenciasDoDiaCalculations";
import { PrevisaoAusenciasFuturas } from "./PrevisaoAusenciasFuturas";
import { calcularPrevisaoAusenciasFuturas } from "../utils/previsaoAusenciasCalculations";
import {
  ModalDetalhesMetricaGeral,
  TipoMetricaGeral,
} from "./ModalDetalhesMetricaGeral";
import { Registro } from "../types";

interface TabPainelProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onSalvarEvento?: (evento: EventoEscolar) => Promise<boolean>;
  onExcluirEvento?: (eventoId: string) => Promise<boolean>;
  onSincronizarBancoHoras?: (evento: EventoEscolar) => Promise<boolean>;
  onNavegarParaRegistro?: (dataInicial?: string) => void;
  onSelecionarServidor?: (funcionarioId: string) => void;
  onSalvarRegistros?: (novosRegistros: Registro[], novosFuncionarios: Funcionario[]) => Promise<boolean>;
  onAtualizarSubstituto?: (registroIds: string[], novoSubstituto: string) => Promise<boolean>;
  onExcluirRegistro?: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
}

export const TabPainel: React.FC<TabPainelProps> = ({
  state,
  onShowToast,
  onSalvarEvento,
  onExcluirEvento,
  onSincronizarBancoHoras,
  onNavegarParaRegistro,
  onSelecionarServidor,
  onSalvarRegistros,
  onAtualizarSubstituto,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
}) => {
  // Inicializa com o mês corrente padrão ("2026-09") ou "todos"
  const [filtroPeriodo, setFiltroPeriodo] = useState<FiltroPeriodo>({
    tipo: "mes",
    valor: "2026-09",
  });

  // Estado para o modal de relação de ausentes
  const [showModalAusentes, setShowModalAusentes] = useState(false);
  const [categoriaModal, setCategoriaModal] = useState<"todas" | "atestados" | "faltas">("todas");

  // Estado para o modal de detalhamento das métricas executivas gerais (Ativos, Alerta, Saldo, Débito, Crédito)
  const [modalMetricaGeral, setModalMetricaGeral] = useState<TipoMetricaGeral | null>(null);

  // Estado para o modal de Relatório em Lista Simples (Faltas, Atrasos e Banco de Horas por Mês)
  const [showModalRelatorioMensal, setShowModalRelatorioMensal] = useState(false);
  const [mesModalRelatorio, setMesModalRelatorio] = useState<string>("2026-09");

  // Visão do Painel: "geral" (balanço padrão), "ausencias_hoje" (relação de ausentes de hoje), "previsao" (previsão de ausências futuras), "pericia" (afastamentos e perícia médica), "sabados" (sábados letivos e eventos escolares) ou "atrasos" (histórico detalhado de atrasos)
  const [visaoPainel, setVisaoPainel] = useState<"geral" | "ausencias_hoje" | "previsao" | "pericia" | "sabados" | "atrasos">("geral");
  const ausenciasHojeStats = useMemo(() => calcularAusentesDoDia(state), [state]);
  const previsao7diasStats = useMemo(() => calcularPrevisaoAusenciasFuturas(state, 7), [state]);
  const periciaStats = useMemo(() => calcularTabelaPericiaMedica(state, 2026), [state]);
  const sabadosStats = useMemo(
    () => calcularEstatisticasSabadosEventos(state.eventosEscolares || [], state.funcionarios, 2026),
    [state.eventosEscolares, state.funcionarios]
  );
  const totalAtrasosCount = useMemo(
    () => state.registros.filter((r) => r.tipo === "atraso" && !r.excluidoEm).length,
    [state.registros]
  );

  const stats = calcularEstatisticasGerais(state, filtroPeriodo);
  const dadosConsolidados = calcularConsolidadoPorMesEAno(state);
  const historico6Meses = calcularHistorico6Meses(state);
  const distribuicao = calcularDistribuicaoPorTipo(state);
  const totalRegistros = distribuicao.reduce((acc, cur) => acc + cur.count, 0);

  const handleExportarPDF = (monthTarget?: string) => {
    try {
      const mesParaExportar =
        monthTarget ||
        (filtroPeriodo.tipo === "mes" ? filtroPeriodo.valor : getCurrentMonthKey());
      exportRelatorioPDF(state, mesParaExportar);
      onShowToast(
        "sucesso",
        `Relatório PDF gerado para ${formatMonthYearFull(mesParaExportar)}!`
      );
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      onShowToast("erro", "Falha ao gerar o relatório PDF.");
    }
  };

  const handleImprimir = () => {
    window.print();
  };

  // Cálculo de escala para o gráfico de 6 meses
  const maxValorMes = Math.max(
    ...historico6Meses.map((m) => Math.max(m.debitoMin, m.creditoMin)),
    120 // valor mínimo de escala (2 horas)
  );

  return (
    <div id="tab-painel-container" className="space-y-5 pb-20">
      {/* Banner Oficial Institucional EMDRA 40 Anos */}
      <div
        id="banner-institucional-emdra"
        className="bg-gradient-to-r from-[#123e25] via-[#1b5835] to-[#14472b] text-white p-4 rounded-2xl shadow-sm border border-[#2a7a4c]/40 flex items-center justify-between gap-3.5"
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/emdra-logo.svg"
            alt="Selo Comemorativo EMDRA 40 Anos"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-md ring-2 ring-white/30 shrink-0 object-cover"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-[#c7edd6] border border-white/20">
                1986 — 2026 • 40 Anos de História
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold font-serif text-white tracking-tight mt-0.5 truncate">
              Escola Municipal Deputado Renato Azeredo
            </h2>
            <p className="text-[11px] text-[#a9dec0] truncate">
              Gestão Integrada de Ponto, Banco de Horas e Frequência dos Servidores
            </p>
          </div>
        </div>
      </div>

      {/* Seletor de Visão do Painel: Balanço Geral vs Ausências de Hoje vs Histórico de Atrasos vs Perícia Médica vs Sábados Letivos & Eventos */}
      <div
        id="seletor-visao-painel"
        className="p-1.5 bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 no-print"
      >
        <button
          id="btn-tab-visao-geral"
          onClick={() => setVisaoPainel("geral")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "geral"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Balanço Geral</span>
        </button>

        <button
          id="btn-tab-visao-ausencias-hoje"
          onClick={() => setVisaoPainel("ausencias_hoje")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "ausencias_hoje"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Ausências de Hoje</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
              visaoPainel === "ausencias_hoje"
                ? "bg-white/20 text-white"
                : ausenciasHojeStats.totalAusentes > 0
                ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-extrabold"
                : "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            {ausenciasHojeStats.totalAusentes}
          </span>
        </button>

        <button
          id="btn-tab-visao-previsao"
          onClick={() => setVisaoPainel("previsao")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "previsao"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Previsão Futura</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
              visaoPainel === "previsao"
                ? "bg-white/20 text-white"
                : previsao7diasStats.totalAusenciasOcorrencias > 0
                ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-extrabold"
                : "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            {previsao7diasStats.totalAusenciasOcorrencias}
          </span>
        </button>

        <button
          id="btn-tab-visao-atrasos"
          onClick={() => setVisaoPainel("atrasos")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "atrasos"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Histórico de Atrasos</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
              visaoPainel === "atrasos"
                ? "bg-white/20 text-white"
                : "bg-[#b84a28]/15 text-[#b84a28] dark:text-[#f0896e]"
            }`}
          >
            {totalAtrasosCount}
          </span>
        </button>

        <button
          id="btn-tab-visao-pericia"
          onClick={() => setVisaoPainel("pericia")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "pericia"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          <span>Afastamentos & Perícia</span>
          {periciaStats.totalCriticosPericia > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white animate-pulse">
              {periciaStats.totalCriticosPericia} {periciaStats.totalCriticosPericia === 1 ? "alerta" : "alertas"}
            </span>
          )}
        </button>

        <button
          id="btn-tab-visao-sabados"
          onClick={() => setVisaoPainel("sabados")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            visaoPainel === "sabados"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#252b21]"
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Sábados & Eventos</span>
          {sabadosStats.diasAteProximoEvento !== null && sabadosStats.diasAteProximoEvento <= 20 ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white">
              {sabadosStats.diasAteProximoEvento === 0
                ? "Hoje"
                : `Em ${sabadosStats.diasAteProximoEvento}d`}
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
              {sabadosStats.totalEventos}
            </span>
          )}
        </button>
      </div>

      {visaoPainel === "ausencias_hoje" ? (
        <PainelAusentesHoje
          state={state}
          onNavegarParaRegistro={onNavegarParaRegistro}
          onSelecionarServidor={onSelecionarServidor}
          onAbrirPrevisaoFutura={() => setVisaoPainel("previsao")}
          onShowToast={onShowToast}
          onSalvarRegistros={onSalvarRegistros}
          onAtualizarSubstituto={onAtualizarSubstituto}
          onExcluirRegistro={onExcluirRegistro}
          onExcluirRegistrosEmLote={onExcluirRegistrosEmLote}
          abaPadrao="dia"
        />
      ) : visaoPainel === "previsao" ? (
        <PrevisaoAusenciasFuturas
          state={state}
          onShowToast={onShowToast}
          onSalvarRegistros={onSalvarRegistros}
          onAtualizarSubstituto={onAtualizarSubstituto}
          onExcluirRegistro={onExcluirRegistro}
          onExcluirRegistrosEmLote={onExcluirRegistrosEmLote}
          onNavegarParaDiaEspecifico={(dataISO) => {
            setVisaoPainel("ausencias_hoje");
          }}
          onSelecionarServidor={onSelecionarServidor}
        />
      ) : visaoPainel === "atrasos" ? (
        <TabelaHistoricoAtrasos
          state={state}
          onShowToast={onShowToast}
          filtroPeriodoPadrao={filtroPeriodo}
        />
      ) : visaoPainel === "pericia" ? (
        <TabelaPericiaMedica state={state} onShowToast={onShowToast} />
      ) : visaoPainel === "sabados" ? (
        <TabelaSabadosEventos
          state={state}
          onShowToast={onShowToast}
          onSalvarEvento={onSalvarEvento}
          onExcluirEvento={onExcluirEvento}
          onSincronizarBancoHoras={onSincronizarBancoHoras}
        />
      ) : (
        <>
          {/* Widget de Resumo de Professores Ausentes Hoje no topo do Balanço Geral */}
          <PainelAusentesHoje
            state={state}
            modoCompacto={true}
            onAbrirVisaoCompleta={() => setVisaoPainel("ausencias_hoje")}
            onAbrirPrevisaoFutura={() => setVisaoPainel("previsao")}
            onNavegarParaRegistro={onNavegarParaRegistro}
            onSelecionarServidor={onSelecionarServidor}
            onShowToast={onShowToast}
            onSalvarRegistros={onSalvarRegistros}
            onAtualizarSubstituto={onAtualizarSubstituto}
          />

      {/* Barra de Filtro de Mês e Ano (Solicitação: Dados por Mês e Ano) */}
      <div
        id="barra-filtro-mes-ano"
        className="bg-white dark:bg-[#1e221b] p-3.5 sm:p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 flex items-center justify-center text-[#165131] dark:text-[#7ad48f]">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                  Período Selecionado:
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f] border border-[#165131]/20">
                  {stats.rotuloPeriodo}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Alterne entre meses e anos para analisar ausências, atestados, faltas e saldos específicos
              </p>
            </div>
          </div>

          {/* Seletor Dropdown de Mês Específico */}
          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="select-filtro-mes-ano" className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
              Mês / Ano:
            </label>
            <select
              id="select-filtro-mes-ano"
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
              className="py-1.5 px-3 min-h-[38px] text-xs font-medium rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
            >
              <optgroup label="Visão Geral">
                <option value="todos">Todo o Histórico Geral</option>
              </optgroup>
              <optgroup label="Por Ano Completo">
                {dadosConsolidados.anosDisponiveis.map((ano) => (
                  <option key={`ano-${ano}`} value={`ano-${ano}`}>
                    Ano {ano} Completo
                  </option>
                ))}
              </optgroup>
              <optgroup label="Por Mês Individual">
                {dadosConsolidados.consolidadoMeses.map((m) => (
                  <option key={m.monthKey} value={m.monthKey}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        {/* Chips de Atalho Rápido */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 text-xs touch-pan-x no-scrollbar">
          <span className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 shrink-0 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Atalhos:
          </span>

          {/* Botão Mês Atual (Setembro 2026) */}
          <button
            onClick={() => setFiltroPeriodo({ tipo: "mes", valor: "2026-09" })}
            className={`px-3 py-1.5 min-h-[32px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
              filtroPeriodo.tipo === "mes" && filtroPeriodo.valor === "2026-09"
                ? "bg-[#165131] text-white font-bold shadow-xs"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2e3629]"
            }`}
          >
            <span>Setembro / 2026 (Atual)</span>
          </button>

          {/* Botão Ano 2026 */}
          <button
            onClick={() => setFiltroPeriodo({ tipo: "ano", valor: "2026" })}
            className={`px-3 py-1.5 min-h-[32px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
              filtroPeriodo.tipo === "ano" && filtroPeriodo.valor === "2026"
                ? "bg-[#3d5028] text-white font-bold shadow-xs"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2e3629]"
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>Ano 2026 (Consolidado)</span>
          </button>

          {/* Botão Todo o Histórico */}
          <button
            onClick={() => setFiltroPeriodo({ tipo: "todos", valor: "todos" })}
            className={`px-3 py-1.5 min-h-[32px] rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
              filtroPeriodo.tipo === "todos"
                ? "bg-neutral-800 text-white font-bold shadow-xs dark:bg-neutral-200 dark:text-neutral-900"
                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2e3629]"
            }`}
          >
            <span>Histórico Total</span>
          </button>
        </div>
      </div>

      {/* Botões de Exportação no Topo */}
      <div className="flex items-center justify-between gap-2 flex-wrap no-print">
        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Painel Gerencial da Direção • {stats.rotuloPeriodo}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="btn-imprimir-relatorio"
            onClick={handleImprimir}
            className="px-3 py-2 min-h-[44px] bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-700 dark:text-neutral-200 text-xs font-semibold rounded-xl hover:bg-neutral-50 dark:hover:bg-[#262c22] flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0"
            title="Imprimir visualização formatada"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Imprimir</span>
          </button>

          {/* Botão para Exportar Relatório em Lista Simples (Faltas, Atrasos e Banco de Horas por Mês) */}
          <button
            id="btn-exportar-relatorio-mensal-lista"
            onClick={() => {
              const mesAlvo = filtroPeriodo.tipo === "mes" ? filtroPeriodo.valor : "2026-09";
              setMesModalRelatorio(mesAlvo);
              setShowModalRelatorioMensal(true);
            }}
            className="px-3.5 py-2 min-h-[44px] bg-[#3d5028] hover:bg-[#2d3b1e] text-white text-xs font-semibold rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            title="Exportar relatório em formato de lista simples com faltas, atrasos e banco de horas de todos os servidores"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Lista Simples (Mês)</span>
          </button>

          <button
            id="btn-exportar-pdf"
            onClick={() => handleExportarPDF()}
            className="px-3.5 py-2 min-h-[44px] bg-[#165131] hover:bg-[#103e25] text-white text-xs font-semibold rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Exportar PDF ({stats.rotuloPeriodo})</span>
          </button>
        </div>
      </div>

      {/* Estatísticas Gerais (5 métricas interativas com layout responsivo mobile 2-cols) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
        {/* 1. Ativos */}
        <button
          id="btn-kpi-servidores-ativos"
          type="button"
          onClick={() => setModalMetricaGeral("ativos")}
          className="bg-white dark:bg-[#1e221b] p-3 sm:p-3.5 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] hover:border-[#3d5028] dark:hover:border-[#88b056] shadow-2xs hover:shadow-md transition-all text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#3d5028]/40"
          title="Clique para ver a relação detalhada de todos os servidores ativos"
        >
          <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">
            Servidores Ativos
          </span>
          <p className="text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
            {stats.totalFuncionariosAtivos}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
              {stats.contagemEmDia} em dia
            </span>
            <span className="text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] group-hover:underline">
              Ver lista →
            </span>
          </div>
        </button>

        {/* 2. Em Alerta */}
        <button
          id="btn-kpi-servidores-alerta"
          type="button"
          onClick={() => setModalMetricaGeral("alerta")}
          className="bg-white dark:bg-[#1e221b] p-3 sm:p-3.5 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] hover:border-[#b84a28] dark:hover:border-[#f0896e] shadow-2xs hover:shadow-md transition-all text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#b84a28]/40"
          title="Clique para ver quais servidores estão em alerta crítico ou com débito elevado"
        >
          <span className="text-[10px] uppercase font-bold text-[#b84a28] dark:text-[#f0896e] mb-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Em Alerta
          </span>
          <p className="text-xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
            {stats.quantosEmAlerta}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
              requerem atenção
            </span>
            <span className="text-[10px] font-bold text-[#b84a28] dark:text-[#f0896e] group-hover:underline">
              Ver alertas →
            </span>
          </div>
        </button>

        {/* 3. Saldo Líquido da Escola (Destaque em largura total no mobile) */}
        <button
          id="btn-kpi-saldo-liquido-escola"
          type="button"
          onClick={() => setModalMetricaGeral("saldo")}
          className="bg-white dark:bg-[#1e221b] p-3 sm:p-3.5 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] hover:border-blue-500 dark:hover:border-blue-400 shadow-2xs hover:shadow-md transition-all col-span-2 sm:col-span-1 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          title="Clique para ver o extrato patrimonial e balanço de horas da escola"
        >
          <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">
            Saldo Líquido da Escola
          </span>
          <p
            className={`text-xl font-bold font-mono ${
              stats.saldoLiquidoEscola >= 0
                ? "text-[#2e7d32] dark:text-[#7ad48f]"
                : "text-[#b84a28] dark:text-[#f0896e]"
            }`}
          >
            {formatMinutes(stats.saldoLiquidoEscola)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
              {stats.saldoLiquidoEscola >= 0 ? "Crédito a favor da equipe" : "Débito geral pendente"}
            </span>
            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 group-hover:underline">
              Ver extrato →
            </span>
          </div>
        </button>

        {/* 4. Total em Débito */}
        <button
          id="btn-kpi-total-em-debito"
          type="button"
          onClick={() => setModalMetricaGeral("debito")}
          className="bg-white dark:bg-[#1e221b] p-3 sm:p-3.5 rounded-2xl border border-[#ecc5b6] dark:border-[#5a2e21] hover:border-[#b84a28] dark:hover:border-[#f0896e] shadow-2xs hover:shadow-md transition-all col-span-1 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#b84a28]/40"
          title="Clique para ver a relação de todos os servidores com débito de banco de horas"
        >
          <span className="text-[10px] uppercase font-bold text-[#b84a28] dark:text-[#f0896e] block mb-1">
            Total em Débito
          </span>
          <p className="text-lg font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
            {formatMinutes(-stats.totalEmDebito)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate block">
              {stats.contagemDevedores} devendo
            </span>
            <span className="text-[10px] font-bold text-[#b84a28] dark:text-[#f0896e] group-hover:underline">
              Ver quem deve →
            </span>
          </div>
        </button>

        {/* 5. Total em Crédito */}
        <button
          id="btn-kpi-total-em-credito"
          type="button"
          onClick={() => setModalMetricaGeral("credito")}
          className="bg-white dark:bg-[#1e221b] p-3 sm:p-3.5 rounded-2xl border border-[#c4e4c4] dark:border-[#2b4f31] hover:border-[#2e7d32] dark:hover:border-[#7ad48f] shadow-2xs hover:shadow-md transition-all col-span-1 sm:col-span-2 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#2e7d32]/40"
          title="Clique para ver a relação de servidores com saldo positivo de banco de horas"
        >
          <span className="text-[10px] uppercase font-bold text-[#2e7d32] dark:text-[#7ad48f] block mb-1">
            Total em Crédito
          </span>
          <p className="text-lg font-bold font-mono text-[#2e7d32] dark:text-[#7ad48f]">
            {formatMinutes(stats.totalEmCredito)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate block">
              {stats.contagemCredito} com crédito
            </span>
            <span className="text-[10px] font-bold text-[#2e7d32] dark:text-[#7ad48f] group-hover:underline">
              Ver credores →
            </span>
          </div>
        </button>
      </div>

      {/* Quadro Consolidado de Ausências, Atestados e Faltas da Escola */}
      <div
        id="painel-ausencias-consolidado"
        className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#d8e2cf] dark:border-[#333a2d] shadow-2xs space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#2e5b38]/10 dark:bg-[#2e5b38]/30 flex items-center justify-center text-[#2e5b38] dark:text-[#7ad48f]">
              <CalendarX className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#242921] dark:text-[#eaece8]">
                  Balanço Geral de Ausências e Faltas
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f]">
                  {stats.rotuloPeriodo}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Ocorrências de ausências, atestados médicos e faltas contabilizadas no período de análise
              </p>
            </div>
          </div>
        </div>

        {/* 4 Cartões de Métricas de Ausência (Incluindo Ausentes Hoje) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Card 1: Ausentes Hoje (Dia Atual em Tempo Real) */}
          <button
            onClick={() => setVisaoPainel("ausencias_hoje")}
            className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-colors cursor-pointer group ${
              ausenciasHojeStats.totalAusentes > 0
                ? "bg-amber-50/90 dark:bg-amber-950/30 border-amber-300/80 dark:border-amber-900/50 hover:bg-amber-100/80"
                : "bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300/80 dark:border-emerald-900/50 hover:bg-emerald-100/80"
            }`}
          >
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                ausenciasHojeStats.totalAusentes > 0
                  ? "bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 group-hover:bg-amber-300/80"
                  : "bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 group-hover:bg-emerald-300/80"
              }`}
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300 block">
                  Ausentes Hoje
                </span>
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-[#165131] text-white">
                  Hoje
                </span>
              </div>
              <p
                className={`text-lg font-bold font-mono ${
                  ausenciasHojeStats.totalAusentes > 0
                    ? "text-amber-800 dark:text-amber-300"
                    : "text-emerald-800 dark:text-emerald-300"
                }`}
              >
                {ausenciasHojeStats.totalAusentes}{" "}
                <span className="text-xs font-normal">
                  {ausenciasHojeStats.totalAusentes === 1 ? "servidor" : "servidores"}
                </span>
              </p>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                Ver quem faltou <ChevronRight className="w-2.5 h-2.5" />
              </span>
            </div>
          </button>

          {/* Total Geral de Ausências */}
          <button
            onClick={() => {
              setCategoriaModal("todas");
              setShowModalAusentes(true);
            }}
            className="p-3 rounded-xl bg-neutral-50 dark:bg-[#262c22] border border-neutral-200/80 dark:border-neutral-700/60 flex items-center gap-3 text-left hover:bg-neutral-100 dark:hover:bg-[#2e3629] transition-colors cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-neutral-200/60 dark:bg-neutral-700/50 flex items-center justify-center text-neutral-700 dark:text-neutral-200 shrink-0 group-hover:bg-[#165131]/10 group-hover:text-[#165131] transition-colors">
              <CalendarX className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block">
                Total de Ausências
              </span>
              <p className="text-lg font-bold font-mono text-neutral-800 dark:text-neutral-100">
                {stats.totalGeralAusencias} <span className="text-xs font-normal">ocorrências</span>
              </p>
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1">
                Ver relação <ChevronRight className="w-2.5 h-2.5" />
              </span>
            </div>
          </button>

          {/* Atestados Médicos (Abonadas) */}
          <div className="p-3 rounded-xl bg-[#f0f9f1] dark:bg-[#1a3321] border border-[#c4e4c4] dark:border-[#2b4f31] flex flex-col justify-between transition-colors">
            <button
              onClick={() => {
                setCategoriaModal("atestados");
                setShowModalAusentes(true);
              }}
              className="flex items-center gap-3 text-left w-full cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-lg bg-[#2e7d32]/15 dark:bg-[#2e7d32]/30 flex items-center justify-center text-[#2e7d32] dark:text-[#7ad48f] shrink-0 group-hover:bg-[#2e7d32]/25 transition-colors">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] uppercase font-bold text-[#2e7d32] dark:text-[#7ad48f] block">
                  Atestados Médicos
                </span>
                <p className="text-lg font-bold font-mono text-[#2e7d32] dark:text-[#7ad48f]">
                  {stats.totalGeralAtestados} <span className="text-xs font-normal">abonados</span>
                </p>
                <span className="text-[10px] text-emerald-600/70 dark:text-emerald-400/70 flex items-center gap-1">
                  Ver relação rápida <ChevronRight className="w-2.5 h-2.5" />
                </span>
              </div>
            </button>
            <button
              onClick={() => setVisaoPainel("pericia")}
              className="mt-2 pt-2 border-t border-[#c4e4c4]/60 dark:border-[#2b4f31]/60 text-[10px] font-bold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Stethoscope className="w-3 h-3 text-red-600 dark:text-red-400" />
                Tabela de Perícia Médica
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 font-extrabold text-[9px]">
                {periciaStats.totalCriticosPericia} alertas
              </span>
            </button>
          </div>

          {/* Faltas Não Abonadas */}
          <button
            onClick={() => {
              setCategoriaModal("faltas");
              setShowModalAusentes(true);
            }}
            className="p-3 rounded-xl bg-[#fdf2ef] dark:bg-[#341d18] border border-[#ecc5b6] dark:border-[#5a2e21] flex items-center gap-3 text-left hover:bg-[#fce9e4] dark:hover:bg-[#3d241f] transition-colors cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#b84a28]/15 dark:bg-[#b84a28]/30 flex items-center justify-center text-[#b84a28] dark:text-[#f0896e] shrink-0 group-hover:bg-[#b84a28]/25 transition-colors">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-[#b84a28] dark:text-[#f0896e] block">
                Faltas Não Abonadas
              </span>
              <p className="text-lg font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
                {stats.totalGeralFaltas} <span className="text-xs font-normal">com débito</span>
              </p>
              <span className="text-[10px] text-red-600/70 dark:text-red-400/70 flex items-center gap-1">
                Ver relação <ChevronRight className="w-2.5 h-2.5" />
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Gráfico de Barras Recharts: Distribuição Mensal de Horas Extras e Faltas Acumuladas da Equipe */}
      <GraficoHorasExtrasFaltasRecharts
        state={state}
        ano={filtroPeriodo.tipo === "ano" ? Number(filtroPeriodo.valor) || 2026 : 2026}
        mesSelecionado={filtroPeriodo.tipo === "mes" ? filtroPeriodo.valor : undefined}
        onSelecionarMes={(mKey) => {
          setFiltroPeriodo({ tipo: "mes", valor: mKey });
          onShowToast("info", `Painel sincronizado para o mês ${formatMonthYearFull(mKey)}`);
        }}
      />

      {/* Gráfico de Barras Recharts: Faltas e Picos de Ausência por Mês do Ano Corrente */}
      <GraficoFaltasRecharts
        consolidadoMeses={dadosConsolidados.consolidadoMeses}
        ano={2026}
        mesSelecionado={filtroPeriodo.tipo === "mes" ? filtroPeriodo.valor : undefined}
        onSelecionarMes={(mKey) => {
          setFiltroPeriodo({ tipo: "mes", valor: mKey });
          onShowToast("info", `Painel sincronizado para o mês ${formatMonthYearFull(mKey)}`);
        }}
      />

      {/* Demonstrativo Consolidado Mês a Mês e Ano a Ano (Solicitação Explícita) */}
      <div
        id="tabela-consolidado-mes-ano"
        className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 flex items-center justify-center text-[#165131] dark:text-[#7ad48f]">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                Demonstrativo de Ausências e Faltas por Mês e Ano
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Histórico consolidado detalhado de ocorrências, faltas, atestados e saldos da escola EMDRA
              </p>
            </div>
          </div>
        </div>

        {/* Resumo por Ano Consolidado */}
        {dadosConsolidados.consolidadoAnos.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {dadosConsolidados.consolidadoAnos.map((anoItem) => (
              <div
                key={`card-ano-${anoItem.year}`}
                className="p-3 rounded-xl bg-neutral-50/80 dark:bg-[#252b21] border border-[#d8e2cf] dark:border-[#3b4437] flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block">
                    Total Consolidado
                  </span>
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#165131] text-white font-mono text-xs">
                      {anoItem.year}
                    </span>
                    <span>{anoItem.meses.length} {anoItem.meses.length === 1 ? "mês com registros" : "meses registrados"}</span>
                  </h4>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block">Ausências</span>
                    <span className="font-mono font-bold text-xs text-neutral-800 dark:text-neutral-200">
                      {anoItem.totalAusencias}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">Atestados</span>
                    <span className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300">
                      {anoItem.totalAtestados}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-red-600 dark:text-red-400 block">Faltas</span>
                    <span className="font-mono font-bold text-xs text-red-700 dark:text-red-300">
                      {anoItem.totalFaltas}
                    </span>
                  </div>
                  <div>
                    <button
                      onClick={() => setFiltroPeriodo({ tipo: "ano", valor: String(anoItem.year) })}
                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 cursor-pointer"
                      title={`Filtrar painel para o ano ${anoItem.year}`}
                    >
                      Filtrar Ano
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tabela de Meses */}
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-100/80 dark:bg-[#252b21] text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-2.5 px-3">Mês / Ano</th>
                <th className="py-2.5 px-3 text-center">Ausências Totais</th>
                <th className="py-2.5 px-3 text-center text-emerald-700 dark:text-emerald-400">Atestados Médicos</th>
                <th className="py-2.5 px-3 text-center text-red-700 dark:text-red-400">Faltas (Banco)</th>
                <th className="py-2.5 px-3 text-center text-amber-700 dark:text-amber-400">Faltas (Assumidas)</th>
                <th className="py-2.5 px-3 text-center">Atrasos</th>
                <th className="py-2.5 px-3 text-right">Saldo do Mês</th>
                <th className="py-2.5 px-3 text-center">Servidores</th>
                <th className="py-2.5 px-3 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {dadosConsolidados.consolidadoMeses.map((mesItem) => {
                const isSelecionado =
                  filtroPeriodo.tipo === "mes" && filtroPeriodo.valor === mesItem.monthKey;

                return (
                  <tr
                    key={`linha-mes-${mesItem.monthKey}`}
                    className={`transition-colors ${
                      isSelecionado
                        ? "bg-[#165131]/5 dark:bg-[#165131]/15 font-semibold"
                        : "hover:bg-neutral-50/60 dark:hover:bg-[#252b21]/40"
                    }`}
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-neutral-800 dark:text-neutral-200">
                          {mesItem.label}
                        </span>
                        {isSelecionado && (
                          <span className="text-[9px] px-1.5 py-0.2 bg-[#165131] text-white rounded font-bold">
                            Ativo
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-neutral-900 dark:text-neutral-100">
                      {mesItem.totalAusencias}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {mesItem.totalAtestados}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-red-700 dark:text-red-400">
                      {mesItem.totalFaltas}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700 dark:text-amber-400">
                      {mesItem.totalFaltasAssumidas}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-neutral-600 dark:text-neutral-400">
                      {mesItem.totalAtrasos}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${
                        mesItem.saldoMin >= 0
                          ? "text-[#2e7d32] dark:text-[#7ad48f]"
                          : "text-[#b84a28] dark:text-[#f0896e]"
                      }`}
                    >
                      {formatMinutes(mesItem.saldoMin)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-neutral-600 dark:text-neutral-400">
                      {mesItem.servidoresComAusencia} com ausência
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setFiltroPeriodo({ tipo: "mes", valor: mesItem.monthKey })}
                          className={`px-2 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                            isSelecionado
                              ? "bg-[#165131] text-white font-bold"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                          }`}
                          title={`Ver painel focado em ${mesItem.label}`}
                        >
                          Ver no Painel
                        </button>
                        <button
                          onClick={() => handleExportarPDF(mesItem.monthKey)}
                          className="p-1 rounded-md text-neutral-500 hover:text-[#165131] hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          title={`Baixar PDF de ${mesItem.label}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setMesModalRelatorio(mesItem.monthKey);
                            setShowModalRelatorioMensal(true);
                          }}
                          className="p-1 rounded-md text-neutral-500 hover:text-[#3d5028] hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          title={`Exportar Relatório em Lista Simples de ${mesItem.label}`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabela Detalhada com o Histórico de Atrasos dos Funcionários e Exportação para Lista Simples */}
      <TabelaHistoricoAtrasos
        state={state}
        onShowToast={onShowToast}
        filtroPeriodoPadrao={filtroPeriodo}
      />

      {/* Lista de Alertas (Regra crítica: acumulativos, ordenados dos maiores devedores para os menores) */}
      <div id="painel-alertas-container" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#b84a28] dark:text-[#f0896e] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Servidores em Alerta no Mês ({stats.alertas.length})
          </h3>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
            Maiores devedores primeiro
          </span>
        </div>

        {stats.alertas.length === 0 ? (
          <div className="p-4 bg-[#eaf6ea] dark:bg-[#19311e] rounded-2xl border border-[#c4e4c4] dark:border-[#2b4f31] text-[#1d6e2e] dark:text-[#7ad48f] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Nenhum servidor em situação de alerta neste mês. Equipe com frequência regular!</span>
          </div>
        ) : (
          <div className="space-y-2">
            {stats.alertas.map((alerta) => (
              <div
                key={alerta.funcionario.id}
                id={`alerta-card-${alerta.funcionario.id}`}
                className="p-3.5 bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ecc5b6] dark:border-[#5a2e21] shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-[#242921] dark:text-[#eaece8]">
                      {alerta.funcionario.nome}
                    </h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {alerta.funcionario.cargo || "Servidor"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block">Saldo Total</span>
                    <span className="font-mono font-bold text-xs text-[#b84a28] dark:text-[#f0896e]">
                      {formatMinutes(alerta.saldoMinutosTotal)}
                    </span>
                  </div>
                </div>

                {/* Motivos que se acumulam */}
                <div className="space-y-1 pt-1 border-t border-neutral-100 dark:border-neutral-800">
                  {alerta.motivos.map((motivo, mIdx) => (
                    <div
                      key={mIdx}
                      className="flex items-center gap-1.5 text-[11px] text-[#b84a28] dark:text-[#f0896e] font-medium"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b84a28] shrink-0" />
                      <span>{motivo}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dois Rankings Lado a Lado: Maiores Devedores e Maiores Créditos (Top 5 cada) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Top 5 Devedores */}
        <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#b84a28] dark:text-[#f0896e] flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4" />
            Maiores Devedores (Top 5)
          </h3>

          {stats.maioresDevedores.length === 0 ? (
            <p className="text-xs text-neutral-400 italic py-2">Nenhum servidor com saldo devedor.</p>
          ) : (
            <div className="space-y-1.5">
              {stats.maioresDevedores.map((item, index) => (
                <div
                  key={item.funcionario.id}
                  className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#fdeee9]/50 dark:bg-[#381c16]/40 border border-[#f7cbbe]/50 dark:border-[#5b2a1f]"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="font-mono font-bold text-[11px] text-neutral-400 w-4">
                      #{index + 1}
                    </span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
                      {item.funcionario.nome}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-xs text-[#b84a28] dark:text-[#f0896e] shrink-0">
                    {formatMinutes(item.saldo)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top 5 Maiores Créditos */}
        <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#2e7d32] dark:text-[#7ad48f] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            Maiores Créditos (Top 5)
          </h3>

          {stats.maioresCreditos.length === 0 ? (
            <p className="text-xs text-neutral-400 italic py-2">Nenhum servidor com saldo positivo.</p>
          ) : (
            <div className="space-y-1.5">
              {stats.maioresCreditos.map((item, index) => (
                <div
                  key={item.funcionario.id}
                  className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#eaf6ea]/50 dark:bg-[#19311e]/40 border border-[#c4e4c4]/50 dark:border-[#2b4f31]"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="font-mono font-bold text-[11px] text-neutral-400 w-4">
                      #{index + 1}
                    </span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
                      {item.funcionario.nome}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-xs text-[#2e7d32] dark:text-[#7ad48f] shrink-0">
                    {formatMinutes(item.saldo)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Gráfico de Barras SVG Manual: Débito x Crédito por Mês (Últimos 6 meses) */}
      <div className="bg-white dark:bg-[#1e221b] p-3.5 sm:p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d5028] dark:text-[#88b056] flex items-center gap-1.5">
            <BarChart2 className="w-4 h-4" />
            Débito x Crédito nos Últimos 6 Meses
          </h3>
          {/* Legenda */}
          <div className="flex items-center gap-3 text-[11px]">
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#2e7d32]" />
              <span className="text-neutral-600 dark:text-neutral-300">Crédito</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#b84a28]" />
              <span className="text-neutral-600 dark:text-neutral-300">Débito</span>
            </div>
          </div>
        </div>

        <div className="sm:hidden text-[10px] text-neutral-400 dark:text-neutral-500 italic text-right -mt-1">
          Deslize para ver todos os meses →
        </div>

        {/* SVG Desenho Manual Puro sem biblioteca com rolagem suave */}
        <div className="w-full overflow-x-auto touch-pan-x pb-1">
          <svg
            viewBox="0 0 540 180"
            className="w-full h-44 min-w-[460px] text-neutral-700 dark:text-neutral-300 select-none font-sans"
            role="img"
            aria-label="Gráfico de barras dos últimos 6 meses comparando débito e crédito"
          >
            {/* Linhas de grade sutis */}
            <line x1="30" y1="20" x2="520" y2="20" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" />
            <line x1="30" y1="75" x2="520" y2="75" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" />
            <line x1="30" y1="130" x2="520" y2="130" stroke="currentColor" strokeOpacity="0.15" />

            {/* Linha base do eixo X */}
            <line x1="30" y1="130" x2="520" y2="130" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />

            {historico6Meses.map((item, idx) => {
              const groupX = 50 + idx * 80;
              const barWidth = 24;
              const chartHeight = 100; // altura útil de 30 a 130

              const debitoHeight = Math.min(chartHeight, (item.debitoMin / maxValorMes) * chartHeight);
              const creditoHeight = Math.min(chartHeight, (item.creditoMin / maxValorMes) * chartHeight);

              const debitoY = 130 - debitoHeight;
              const creditoY = 130 - creditoHeight;

              return (
                <g key={item.monthKey} className="transition-all">
                  {/* Barra Crédito (Verde) */}
                  <rect
                    x={groupX}
                    y={creditoY}
                    width={barWidth}
                    height={Math.max(2, creditoHeight)}
                    fill="#2e7d32"
                    rx="3"
                    className="hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <title>{`Crédito: ${formatMinutes(item.creditoMin)}`}</title>
                  </rect>
                  {/* Valor no topo se > 0 */}
                  {item.creditoMin > 0 && (
                    <text
                      x={groupX + barWidth / 2}
                      y={Math.max(15, creditoY - 4)}
                      textAnchor="middle"
                      className="fill-neutral-600 dark:fill-neutral-300 text-[9px] font-mono font-medium"
                    >
                      {item.creditoMin >= 60 ? `${(item.creditoMin / 60).toFixed(0)}h` : `${item.creditoMin}m`}
                    </text>
                  )}

                  {/* Barra Débito (Terracota) */}
                  <rect
                    x={groupX + barWidth + 3}
                    y={debitoY}
                    width={barWidth}
                    height={Math.max(2, debitoHeight)}
                    fill="#b84a28"
                    rx="3"
                    className="hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <title>{`Débito: ${formatMinutes(item.debitoMin)}`}</title>
                  </rect>
                  {/* Valor no topo se > 0 */}
                  {item.debitoMin > 0 && (
                    <text
                      x={groupX + barWidth + 3 + barWidth / 2}
                      y={Math.max(15, debitoY - 4)}
                      textAnchor="middle"
                      className="fill-[#b84a28] dark:fill-[#f0896e] text-[9px] font-mono font-medium"
                    >
                      {item.debitoMin >= 60 ? `${(item.debitoMin / 60).toFixed(0)}h` : `${item.debitoMin}m`}
                    </text>
                  )}

                  {/* Rótulo do Mês no eixo X */}
                  <text
                    x={groupX + barWidth + 1.5}
                    y="152"
                    textAnchor="middle"
                    className="fill-neutral-600 dark:fill-neutral-400 text-[10px] font-mono font-medium"
                  >
                    {formatMonthName(item.monthKey)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Gráfico de Barras Horizontais SVG: Distribuição de Registros por Tipo (Todo o Histórico) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d5028] dark:text-[#88b056] flex items-center gap-1.5">
            <PieChart className="w-4 h-4" />
            Distribuição de Ocorrências por Tipo (Histórico)
          </h3>
          <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
            Total: {totalRegistros} registros
          </span>
        </div>

        {totalRegistros === 0 ? (
          <p className="text-xs text-neutral-400 italic py-2">Nenhum registro ativo cadastrado ainda.</p>
        ) : (
          <div className="space-y-2.5 pt-1">
            {distribuicao.map((item) => {
              const porcentagem = totalRegistros > 0 ? (item.count / totalRegistros) * 100 : 0;
              return (
                <div key={item.tipo} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      {item.label}
                    </span>
                    <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                      {item.count} ({porcentagem.toFixed(1)}%)
                    </span>
                  </div>
                  {/* Barra horizontal em SVG puro */}
                  <svg className="w-full h-3 rounded-full overflow-hidden bg-neutral-100 dark:bg-neutral-800">
                    <rect
                      x="0"
                      y="0"
                      width={`${porcentagem}%`}
                      height="100%"
                      fill={item.color}
                      rx="4"
                    />
                  </svg>
                </div>
              );
            })}
          </div>
        )}
      </div>
        </>
      )}

      {/* Modal de Detalhes da Métrica Executiva Geral (Ativos, Alerta, Saldo, Débito, Crédito) */}
      {modalMetricaGeral && (
        <ModalDetalhesMetricaGeral
          tipo={modalMetricaGeral}
          onClose={() => setModalMetricaGeral(null)}
          state={state}
          rotuloPeriodo={stats.rotuloPeriodo}
          onSelecionarServidor={onSelecionarServidor}
        />
      )}

      {/* Modal de Relação de Professores Ausentes */}
      <RelacaoAusentesModal
        isOpen={showModalAusentes}
        onClose={() => setShowModalAusentes(false)}
        categoria={categoriaModal}
        periodo={stats.rotuloPeriodo}
        servidores={stats.servidoresComAusencias}
      />

      {/* Modal de Exportação do Relatório Mensal em Lista Simples */}
      <ModalRelatorioMensalLista
        state={state}
        isOpen={showModalRelatorioMensal}
        mesInicial={mesModalRelatorio}
        onClose={() => setShowModalRelatorioMensal(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
};

// Sub-componente Modal para exibir a relação de professores
interface RelacaoAusentesModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoria: "todas" | "atestados" | "faltas";
  periodo: string;
  servidores: any[];
}

const RelacaoAusentesModal: React.FC<RelacaoAusentesModalProps> = ({
  isOpen,
  onClose,
  categoria,
  periodo,
  servidores,
}) => {
  if (!isOpen) return null;

  const filtrados = servidores.filter((s) => {
    if (categoria === "todas") return s.totalAusencias > 0;
    if (categoria === "atestados") return s.totalAtestados > 0;
    if (categoria === "faltas") return s.totalFaltas > 0;
    return false;
  });

  const titulos = {
    todas: "Relação Geral de Ausências",
    atestados: "Professores com Atestados Médicos",
    faltas: "Professores com Faltas Não Abonadas",
  };

  const cores = {
    todas: "text-neutral-800 dark:text-neutral-200",
    atestados: "text-[#2e7d32] dark:text-[#7ad48f]",
    faltas: "text-[#b84a28] dark:text-[#f0896e]",
  };

  const bgIcon = {
    todas: "bg-neutral-100 dark:bg-neutral-800",
    atestados: "bg-emerald-100 dark:bg-emerald-950/50",
    faltas: "bg-red-100 dark:bg-red-950/50",
  };

  const iconColor = {
    todas: "text-neutral-600 dark:text-neutral-400",
    atestados: "text-emerald-600 dark:text-emerald-400",
    faltas: "text-red-600 dark:text-red-400",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl border border-neutral-200 dark:border-neutral-700 animate-in zoom-in-95">
        {/* Cabeçalho */}
        <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${bgIcon[categoria]} flex items-center justify-center ${iconColor[categoria]}`}>
              {categoria === "atestados" ? <FileText className="w-5 h-5" /> : <CalendarX className="w-5 h-5" />}
            </div>
            <div>
              <h3 className={`font-bold text-base leading-tight ${cores[categoria]}`}>{titulos[categoria]}</h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">Período: {periodo}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
          {filtrados.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                <Users className="w-6 h-6" />
              </div>
              <p className="text-sm text-neutral-500">Nenhum registro encontrado nesta categoria.</p>
            </div>
          ) : (
            filtrados.map((item) => (
              <div
                key={item.funcionario.id}
                className="p-3 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-neutral-800 dark:text-neutral-100 truncate">
                    {item.funcionario.nome}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {item.funcionario.cargo || "Servidor"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {categoria === "todas" && (
                    <div className="text-center px-2 py-1 rounded-lg bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-700 min-w-[50px]">
                      <span className="text-[9px] uppercase font-bold text-neutral-400 block">Total</span>
                      <span className="font-mono font-bold text-sm text-neutral-800 dark:text-neutral-200">{item.totalAusencias}</span>
                    </div>
                  )}
                  {(categoria === "todas" || categoria === "atestados") && item.totalAtestados > 0 && (
                    <div className="text-center px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 min-w-[50px]">
                      <span className="text-[9px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Atest.</span>
                      <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300">{item.totalAtestados}</span>
                    </div>
                  )}
                  {(categoria === "todas" || categoria === "faltas") && item.totalFaltas > 0 && (
                    <div className="text-center px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 min-w-[50px]">
                      <span className="text-[9px] uppercase font-bold text-red-600 dark:text-red-400 block">Faltas</span>
                      <span className="font-mono font-bold text-sm text-red-700 dark:text-red-300">{item.totalFaltas}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé */}
        <div className="p-3 bg-neutral-50 dark:bg-[#252b21] border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <span className="text-[11px] text-neutral-500">
            Total: <strong>{filtrados.length}</strong> {filtrados.length === 1 ? "servidor" : "servidores"}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-white bg-[#165131] hover:bg-[#103e25] rounded-xl transition-all cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
