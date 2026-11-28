import React, { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Info,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { formatMinutes, formatMonthYearFull } from "../utils/dateUtils";
import { getJornadaEfetiva } from "../utils/calculations";

export interface GraficoHorasExtrasFaltasRechartsProps {
  state: AppState;
  ano?: number;
  mesSelecionado?: string;
  onSelecionarMes?: (monthKey: string) => void;
}

type ModoVisualizacao = "horas" | "quantidade" | "saldo";
type EscopoFaltas = "debito" | "todas";
type PeriodoFiltro = "ate_atual" | "ano_todo";

interface MesDadoGrafico {
  monthKey: string;
  mesNum: number;
  sigla: string;
  nomeCompleto: string;
  rotulo: string;
  horasExtrasMin: number;
  horasExtrasHoras: number;
  horasExtrasQtd: number;
  servidoresExtrasQtd: number;
  faltasDebitoMin: number;
  faltasDebitoHoras: number;
  faltasDebitoQtd: number;
  faltasAbonadasMin: number;
  faltasAbonadasHoras: number;
  faltasAbonadasQtd: number;
  faltasAssumidasMin: number;
  faltasAssumidasQtd: number;
  servidoresFaltasQtd: number;
  // Valores efetivos conforme o filtro de escopo
  faltasEfetivasMin: number;
  faltasEfetivasHoras: number;
  faltasEfetivasQtd: number;
  saldoMin: number;
  saldoHoras: number;
  temAtividade: boolean;
}

export const GraficoHorasExtrasFaltasRecharts: React.FC<GraficoHorasExtrasFaltasRechartsProps> = ({
  state,
  ano = 2026,
  mesSelecionado,
  onSelecionarMes,
}) => {
  const [modoVisualizacao, setModoVisualizacao] = useState<ModoVisualizacao>("horas");
  const [escopoFaltas, setEscopoFaltas] = useState<EscopoFaltas>("debito");
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoFiltro>("ate_atual");
  const [anoAtivo, setAnoAtivo] = useState<number>(ano);

  // Mapeamento de funcionários para agilidade de cálculo de jornada
  const funcMap = useMemo(() => {
    const map = new Map<string, Funcionario>();
    state.funcionarios.forEach((f) => map.set(f.id, f));
    return map;
  }, [state.funcionarios]);

  const jornadaPadraoMin = state.meta?.jornadaPadraoMin || 240;

  // Lista dos 12 meses
  const nomesMeses = [
    { num: 1, sigla: "Jan", nome: "Janeiro" },
    { num: 2, sigla: "Fev", nome: "Fevereiro" },
    { num: 3, sigla: "Mar", nome: "Março" },
    { num: 4, sigla: "Abr", nome: "Abril" },
    { num: 5, sigla: "Mai", nome: "Maio" },
    { num: 6, sigla: "Jun", nome: "Junho" },
    { num: 7, sigla: "Jul", nome: "Julho" },
    { num: 8, sigla: "Ago", nome: "Agosto" },
    { num: 9, sigla: "Set", nome: "Setembro" },
    { num: 10, sigla: "Out", nome: "Outubro" },
    { num: 11, sigla: "Nov", nome: "Novembro" },
    { num: 12, sigla: "Dez", nome: "Dezembro" },
  ];

  // Anos disponíveis a partir dos registros e eventos
  const anosDisponiveis = useMemo(() => {
    const anosSet = new Set<number>();
    anosSet.add(2026);
    state.registros.forEach((r) => {
      if (r.data && !r.excluidoEm) {
        const y = Number(r.data.slice(0, 4));
        if (!isNaN(y)) anosSet.add(y);
      }
    });
    return Array.from(anosSet).sort((a, b) => b - a);
  }, [state.registros]);

  // Agregação dos dados mensais de Horas Extras e Faltas
  const dadosGrafico = useMemo(() => {
    // Registros ativos do ano selecionado
    const prefixoAno = `${anoAtivo}-`;
    const registrosAno = state.registros.filter(
      (r) => !r.excluidoEm && r.data && r.data.startsWith(prefixoAno)
    );

    // Mês atual como limite para "ate_atual" (Setembro = 9 para 2026)
    const mesMaximoFiltro = periodoFiltro === "ate_atual" ? 9 : 12;

    const mesesFiltrados = nomesMeses.filter((m) => m.num <= mesMaximoFiltro);

    return mesesFiltrados.map((m) => {
      const monthKey = `${anoAtivo}-${String(m.num).padStart(2, "0")}`;

      // Registros deste mês
      const regsMes = registrosAno.filter((r) => r.data.startsWith(monthKey));

      let horasExtrasMin = 0;
      let horasExtrasQtd = 0;
      const servidoresExtras = new Set<string>();

      let faltasDebitoMin = 0;
      let faltasDebitoQtd = 0;

      let faltasAbonadasMin = 0;
      let faltasAbonadasQtd = 0;

      let faltasAssumidasMin = 0;
      let faltasAssumidasQtd = 0;

      const servidoresFaltas = new Set<string>();

      regsMes.forEach((r) => {
        const func = funcMap.get(r.funcionarioId);
        const jornada = func ? getJornadaEfetiva(func, jornadaPadraoMin) : jornadaPadraoMin;

        // Horas Extras (Créditos no banco de horas)
        if (r.tipo === "negociacao_credito") {
          const mins = r.minutos && r.minutos > 0 ? Number(r.minutos) : 0;
          horasExtrasMin += mins;
          horasExtrasQtd++;
          servidoresExtras.add(r.funcionarioId);
        } else if (r.tipo === "ajuste" && r.minutos && r.minutos > 0) {
          horasExtrasMin += Number(r.minutos);
          horasExtrasQtd++;
          servidoresExtras.add(r.funcionarioId);
        }

        // Faltas
        if (r.tipo === "falta") {
          const duracaoFalta = r.minutos && r.minutos > 0 ? Number(r.minutos) : jornada;

          if (r.abonada === true) {
            // Falta abonada / Atestado médico
            faltasAbonadasMin += duracaoFalta;
            faltasAbonadasQtd++;
          } else if (r.impactoBanco === false) {
            // Falta assumida (sem débito no banco)
            faltasAssumidasMin += duracaoFalta;
            faltasAssumidasQtd++;
          } else {
            // Falta não abonada (com débito no banco)
            faltasDebitoMin += duracaoFalta;
            faltasDebitoQtd++;
            servidoresFaltas.add(r.funcionarioId);
          }
        }
      });

      // Também computa sábados letivos / eventos escolares confirmados para o mês se houver participantes
      if (state.eventosEscolares && state.eventosEscolares.length > 0) {
        state.eventosEscolares.forEach((ev) => {
          if (ev.data && ev.data.startsWith(monthKey) && ev.participantes) {
            // Verifica se este evento já possui registros gerados no banco para não duplicar
            const jaRegistrado = regsMes.some(
              (r) => r.tipo === "negociacao_credito" && r.observacao?.includes(`[${ev.titulo}]`)
            );
            if (!jaRegistrado) {
              ev.participantes.forEach((p) => {
                if (p.status === "presente" && p.minutosComputados > 0) {
                  horasExtrasMin += p.minutosComputados;
                  horasExtrasQtd++;
                  servidoresExtras.add(p.funcionarioId);
                } else if (p.status === "ausente_injustificado") {
                  faltasDebitoMin += ev.cargaHorariaMin;
                  faltasDebitoQtd++;
                  servidoresFaltas.add(p.funcionarioId);
                }
              });
            }
          }
        });
      }

      // Determina as faltas efetivas conforme a seleção do usuário
      const faltasEfetivasMin =
        escopoFaltas === "debito"
          ? faltasDebitoMin
          : faltasDebitoMin + faltasAbonadasMin + faltasAssumidasMin;

      const faltasEfetivasQtd =
        escopoFaltas === "debito"
          ? faltasDebitoQtd
          : faltasDebitoQtd + faltasAbonadasQtd + faltasAssumidasQtd;

      const horasExtrasHoras = Math.round((horasExtrasMin / 60) * 10) / 10;
      const faltasEfetivasHoras = Math.round((faltasEfetivasMin / 60) * 10) / 10;
      const saldoMin = horasExtrasMin - faltasEfetivasMin;
      const saldoHoras = Math.round((saldoMin / 60) * 10) / 10;

      const temAtividade = horasExtrasMin > 0 || faltasEfetivasMin > 0;

      return {
        monthKey,
        mesNum: m.num,
        sigla: m.sigla,
        nomeCompleto: m.nome,
        rotulo: `${m.sigla}/${String(anoAtivo).slice(2)}`,
        horasExtrasMin,
        horasExtrasHoras,
        horasExtrasQtd,
        servidoresExtrasQtd: servidoresExtras.size,
        faltasDebitoMin,
        faltasDebitoHoras: Math.round((faltasDebitoMin / 60) * 10) / 10,
        faltasDebitoQtd,
        faltasAbonadasMin,
        faltasAbonadasHoras: Math.round((faltasAbonadasMin / 60) * 10) / 10,
        faltasAbonadasQtd,
        faltasAssumidasMin,
        faltasAssumidasQtd,
        servidoresFaltasQtd: servidoresFaltas.size,
        faltasEfetivasMin,
        faltasEfetivasHoras,
        faltasEfetivasQtd,
        saldoMin,
        saldoHoras,
        temAtividade,
      };
    });
  }, [state.registros, state.eventosEscolares, anoAtivo, periodoFiltro, escopoFaltas, funcMap, jornadaPadraoMin]);

  // Estatísticas e Indicadores de Tendência Acumulados
  const statsGerais = useMemo(() => {
    let totalHorasExtrasMin = 0;
    let totalHorasExtrasQtd = 0;
    let totalFaltasMin = 0;
    let totalFaltasQtd = 0;

    let mesPicoExtras: MesDadoGrafico | null = null;
    let mesPicoFaltas: MesDadoGrafico | null = null;
    let mesesComSaldoPositivo = 0;
    let mesesComSaldoNegativo = 0;

    dadosGrafico.forEach((d) => {
      totalHorasExtrasMin += d.horasExtrasMin;
      totalHorasExtrasQtd += d.horasExtrasQtd;
      totalFaltasMin += d.faltasEfetivasMin;
      totalFaltasQtd += d.faltasEfetivasQtd;

      if (!mesPicoExtras || d.horasExtrasMin > mesPicoExtras.horasExtrasMin) {
        mesPicoExtras = d;
      }
      if (!mesPicoFaltas || d.faltasEfetivasMin > mesPicoFaltas.faltasEfetivasMin) {
        mesPicoFaltas = d;
      }

      if (d.saldoMin > 0) mesesComSaldoPositivo++;
      else if (d.saldoMin < 0) mesesComSaldoNegativo++;
    });

    const saldoLiquidoMin = totalHorasExtrasMin - totalFaltasMin;
    const taxaCobertura =
      totalFaltasMin > 0 ? Math.round((totalHorasExtrasMin / totalFaltasMin) * 100) : 100;

    const tendencia: "superavit" | "deficit" | "equilibrio" =
      saldoLiquidoMin > 60
        ? "superavit"
        : saldoLiquidoMin < -60
        ? "deficit"
        : "equilibrio";

    return {
      totalHorasExtrasMin,
      totalHorasExtrasHoras: Math.round((totalHorasExtrasMin / 60) * 10) / 10,
      totalHorasExtrasQtd,
      totalFaltasMin,
      totalFaltasHoras: Math.round((totalFaltasMin / 60) * 10) / 10,
      totalFaltasQtd,
      saldoLiquidoMin,
      saldoLiquidoHoras: Math.round((saldoLiquidoMin / 60) * 10) / 10,
      taxaCobertura,
      tendencia,
      mesPicoExtras,
      mesPicoFaltas,
      mesesComSaldoPositivo,
      mesesComSaldoNegativo,
    };
  }, [dadosGrafico]);

  // Tooltip customizado para Recharts com precisão milimétrica e acessibilidade
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data: MesDadoGrafico = payload[0].payload;
      const isSelected = mesSelecionado === data.monthKey;

      return (
        <div className="bg-white/95 dark:bg-[#1e221b]/95 backdrop-blur-sm p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-lg text-xs space-y-2 min-w-[240px] pointer-events-none">
          <div className="flex items-center justify-between pb-1.5 border-b border-neutral-100 dark:border-neutral-800">
            <span className="font-bold text-neutral-900 dark:text-neutral-100">
              {data.nomeCompleto} de {anoAtivo}
            </span>
            {isSelected && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                Ativo no Painel
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {/* Horas Extras */}
            <div className="flex items-center justify-between gap-3 text-[#165131] dark:text-[#7ad48f]">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#165131] dark:bg-[#7ad48f] inline-block" />
                Horas Extras (Créditos):
              </span>
              <span className="font-mono font-bold">
                {formatMinutes(data.horasExtrasMin)}
                <span className="text-[10px] font-normal text-neutral-500 dark:text-neutral-400 ml-1">
                  ({data.horasExtrasHoras}h)
                </span>
              </span>
            </div>
            <div className="text-[10.5px] text-neutral-500 dark:text-neutral-400 pl-4">
              {data.horasExtrasQtd} lançamento{data.horasExtrasQtd === 1 ? "" : "s"} • {data.servidoresExtrasQtd} servidor{data.servidoresExtrasQtd === 1 ? "" : "es"}
            </div>

            {/* Faltas */}
            <div className="flex items-center justify-between gap-3 text-red-600 dark:text-red-400 pt-1">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 dark:bg-red-400 inline-block" />
                Faltas Acumuladas:
              </span>
              <span className="font-mono font-bold">
                {formatMinutes(data.faltasEfetivasMin)}
                <span className="text-[10px] font-normal text-neutral-500 dark:text-neutral-400 ml-1">
                  ({data.faltasEfetivasHoras}h)
                </span>
              </span>
            </div>
            <div className="text-[10.5px] text-neutral-500 dark:text-neutral-400 pl-4">
              {data.faltasEfetivasQtd} falta{data.faltasEfetivasQtd === 1 ? "" : "s"}
              {escopoFaltas === "todas" && data.faltasAbonadasQtd > 0 && ` (${data.faltasAbonadasQtd} atestados)`}
            </div>

            {/* Saldo Líquido do Mês */}
            <div className="pt-1.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                Saldo do Mês:
              </span>
              <span
                className={`font-mono font-bold ${
                  data.saldoMin >= 0
                    ? "text-[#165131] dark:text-[#7ad48f]"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {data.saldoMin >= 0 ? `+${formatMinutes(data.saldoMin)}` : formatMinutes(data.saldoMin)}
              </span>
            </div>
          </div>

          {onSelecionarMes && (
            <div className="pt-1 border-t border-neutral-100 dark:border-neutral-800 text-[10px] text-center text-neutral-400 dark:text-neutral-500 italic">
              Clique na barra para filtrar este mês no painel
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div
      id="grafico-horas-extras-faltas-container"
      className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-xs space-y-4"
    >
      {/* 1. Cabeçalho do Componente com Controles e Filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-[#165131] dark:text-[#7ad48f] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
                Distribuição Mensal: Horas Extras vs Faltas Acumuladas
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Acompanhamento comparativo de créditos de horas trabalhadas e faltas de toda a equipe ({anoAtivo})
              </p>
            </div>
          </div>
        </div>

        {/* Filtros e Controles de Visualização */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Seletor de Ano */}
          {anosDisponiveis.length > 1 && (
            <div className="flex items-center bg-neutral-100 dark:bg-[#252b21] p-0.5 rounded-lg text-xs">
              {anosDisponiveis.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setAnoAtivo(y)}
                  className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer ${
                    anoAtivo === y
                      ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-white shadow-2xs"
                      : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          {/* Filtro de Período (Até o mês corrente vs Ano Todo) */}
          <div className="flex items-center bg-neutral-100 dark:bg-[#252b21] p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setPeriodoFiltro("ate_atual")}
              className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                periodoFiltro === "ate_atual"
                  ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-white font-bold shadow-2xs"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Jan-Set
            </button>
            <button
              type="button"
              onClick={() => setPeriodoFiltro("ano_todo")}
              className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                periodoFiltro === "ano_todo"
                  ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-white font-bold shadow-2xs"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Ano Completo
            </button>
          </div>

          {/* Alternador de Modo de Métrica (Horas vs Quantidade vs Saldo) */}
          <div className="flex items-center bg-neutral-100 dark:bg-[#252b21] p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setModoVisualizacao("horas")}
              title="Exibir valores em horas reais de trabalho"
              className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer ${
                modoVisualizacao === "horas"
                  ? "bg-[#165131] text-white shadow-2xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              Em Horas (h)
            </button>
            <button
              type="button"
              onClick={() => setModoVisualizacao("quantidade")}
              title="Exibir contagem de ocorrências de horas extras e faltas"
              className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer ${
                modoVisualizacao === "quantidade"
                  ? "bg-[#165131] text-white shadow-2xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              Em Ocorrências (Qtd)
            </button>
            <button
              type="button"
              onClick={() => setModoVisualizacao("saldo")}
              title="Exibir barras comparativas com curva de saldo líquido"
              className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer ${
                modoVisualizacao === "saldo"
                  ? "bg-[#165131] text-white shadow-2xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              Com Curva de Saldo
            </button>
          </div>
        </div>
      </div>

      {/* 2. Cards de Síntese de Tendência (KPIs de Horas Extras e Faltas) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Card 1: Total Horas Extras da Equipe */}
        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/40">
          <div className="flex items-center justify-between text-[#165131] dark:text-[#7ad48f] text-[10px] font-bold uppercase tracking-wider">
            <span>Horas Extras Cumpridas</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black font-mono text-[#165131] dark:text-[#7ad48f]">
              +{formatMinutes(statsGerais.totalHorasExtrasMin)}
            </span>
          </div>
          <div className="text-[10px] text-emerald-800/80 dark:text-emerald-400/80 flex items-center justify-between mt-0.5">
            <span>{statsGerais.totalHorasExtrasHoras}h acumuladas</span>
            <span className="font-semibold">{statsGerais.totalHorasExtrasQtd} registros</span>
          </div>
        </div>

        {/* Card 2: Total Faltas Acumuladas da Equipe */}
        <div className="p-3 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/40">
          <div className="flex items-center justify-between text-red-800 dark:text-red-300 text-[10px] font-bold uppercase tracking-wider">
            <span>Faltas Acumuladas</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black font-mono text-red-700 dark:text-red-400">
              -{formatMinutes(statsGerais.totalFaltasMin)}
            </span>
          </div>
          <div className="text-[10px] text-red-700/80 dark:text-red-400/80 flex items-center justify-between mt-0.5">
            <span>{statsGerais.totalFaltasHoras}h em faltas</span>
            <span className="font-semibold">{statsGerais.totalFaltasQtd} faltas</span>
          </div>
        </div>

        {/* Card 3: Saldo Líquido e Tendência Geral */}
        <div
          className={`p-3 rounded-xl border ${
            statsGerais.saldoLiquidoMin >= 0
              ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30"
              : "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30"
          }`}
        >
          <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400 text-[10px] font-bold uppercase tracking-wider">
            <span>Balanço Líquido Geral</span>
            {statsGerais.saldoLiquidoMin >= 0 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-lg font-black font-mono ${
                statsGerais.saldoLiquidoMin >= 0
                  ? "text-[#165131] dark:text-[#7ad48f]"
                  : "text-amber-700 dark:text-amber-400"
              }`}
            >
              {statsGerais.saldoLiquidoMin >= 0
                ? `+${formatMinutes(statsGerais.saldoLiquidoMin)}`
                : formatMinutes(statsGerais.saldoLiquidoMin)}
            </span>
          </div>
          <div className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between mt-0.5">
            <span>
              {statsGerais.saldoLiquidoMin >= 0 ? "Superávit da Equipe" : "Déficit Pendente"}
            </span>
            <span className="font-semibold">{statsGerais.taxaCobertura}% cobertura</span>
          </div>
        </div>

        {/* Card 4: Destaques de Picos (Maior Crédito vs Maior Ausência) */}
        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between">
          <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Picos de Atividade
          </div>
          <div className="space-y-1 mt-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3 text-emerald-600" /> +Extras:
              </span>
              <span className="font-bold text-neutral-800 dark:text-neutral-200 font-mono">
                {statsGerais.mesPicoExtras?.sigla || "—"} ({statsGerais.mesPicoExtras?.horasExtrasHoras || 0}h)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 flex items-center gap-1">
                <ArrowDownRight className="w-3 h-3 text-red-600" /> -Faltas:
              </span>
              <span className="font-bold text-neutral-800 dark:text-neutral-200 font-mono">
                {statsGerais.mesPicoFaltas?.sigla || "—"} ({statsGerais.mesPicoFaltas?.faltasEfetivasHoras || 0}h)
              </span>
            </div>
          </div>
          <span className="text-[9.5px] text-neutral-400 block mt-0.5">
            Comparativo sazonal
          </span>
        </div>
      </div>

      {/* 3. Filtro secundário: Faltas com Débito vs Todas as Faltas */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Considerar nas faltas:
          </span>
          <button
            type="button"
            onClick={() => setEscopoFaltas("debito")}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              escopoFaltas === "debito"
                ? "bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white font-bold"
                : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300"
            }`}
          >
            Apenas Faltas com Débito no Banco
          </button>
          <button
            type="button"
            onClick={() => setEscopoFaltas("todas")}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              escopoFaltas === "todas"
                ? "bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white font-bold"
                : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300"
            }`}
          >
            Todas as Faltas (+ Atestados Médicos)
          </button>
        </div>

        {mesSelecionado && (
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
            Filtro ativo: <strong>{formatMonthYearFull(mesSelecionado)}</strong>
          </span>
        )}
      </div>

      {/* 4. Gráfico Recharts */}
      <div className="w-full h-80 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          {modoVisualizacao === "saldo" ? (
            <ComposedChart
              data={dadosGrafico}
              margin={{ top: 12, right: 12, left: -10, bottom: 20 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#888888"
                opacity={0.15}
              />
              <XAxis
                dataKey="rotulo"
                tick={{ fontSize: 11, fill: "#888888" }}
                tickLine={false}
                axisLine={{ stroke: "#888888", opacity: 0.25 }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#888888" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${val}h`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: 8, fontSize: 11 }}
                formatter={(value) => (
                  <span className="text-neutral-700 dark:text-neutral-300 font-medium mr-2">
                    {value}
                  </span>
                )}
              />
              <ReferenceLine y={0} stroke="#888888" opacity={0.35} />
              <Bar
                dataKey="horasExtrasHoras"
                name="Horas Extras (h)"
                fill="#165131"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                cursor="pointer"
                onClick={(entry: any) => onSelecionarMes && onSelecionarMes(entry.monthKey)}
              >
                {dadosGrafico.map((entry) => (
                  <Cell
                    key={`cell-extras-${entry.monthKey}`}
                    fill={mesSelecionado === entry.monthKey ? "#0d3520" : "#165131"}
                    stroke={mesSelecionado === entry.monthKey ? "#a3e635" : undefined}
                    strokeWidth={mesSelecionado === entry.monthKey ? 2 : 0}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="faltasEfetivasHoras"
                name="Faltas Acumuladas (h)"
                fill="#dc2626"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                cursor="pointer"
                onClick={(entry: any) => onSelecionarMes && onSelecionarMes(entry.monthKey)}
              >
                {dadosGrafico.map((entry) => (
                  <Cell
                    key={`cell-faltas-${entry.monthKey}`}
                    fill={mesSelecionado === entry.monthKey ? "#991b1b" : "#dc2626"}
                    stroke={mesSelecionado === entry.monthKey ? "#fca5a5" : undefined}
                    strokeWidth={mesSelecionado === entry.monthKey ? 2 : 0}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="saldoHoras"
                name="Saldo Líquido (h)"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#2563eb" }}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          ) : (
            <BarChart
              data={dadosGrafico}
              margin={{ top: 12, right: 12, left: -10, bottom: 20 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#888888"
                opacity={0.15}
              />
              <XAxis
                dataKey="rotulo"
                tick={{ fontSize: 11, fill: "#888888" }}
                tickLine={false}
                axisLine={{ stroke: "#888888", opacity: 0.25 }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#888888" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) =>
                  modoVisualizacao === "horas" ? `${val}h` : `${val}`
                }
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: 8, fontSize: 11 }}
                formatter={(value) => (
                  <span className="text-neutral-700 dark:text-neutral-300 font-medium mr-2">
                    {value}
                  </span>
                )}
              />
              <Bar
                dataKey={
                  modoVisualizacao === "horas" ? "horasExtrasHoras" : "horasExtrasQtd"
                }
                name={
                  modoVisualizacao === "horas"
                    ? "Horas Extras (h)"
                    : "Ocorrências de Horas Extras"
                }
                fill="#165131"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                cursor="pointer"
                onClick={(entry: any) => onSelecionarMes && onSelecionarMes(entry.monthKey)}
              >
                {dadosGrafico.map((entry) => (
                  <Cell
                    key={`cell-extras-${entry.monthKey}`}
                    fill={mesSelecionado === entry.monthKey ? "#0d3520" : "#165131"}
                    stroke={mesSelecionado === entry.monthKey ? "#a3e635" : undefined}
                    strokeWidth={mesSelecionado === entry.monthKey ? 2 : 0}
                  />
                ))}
              </Bar>
              <Bar
                dataKey={
                  modoVisualizacao === "horas"
                    ? "faltasEfetivasHoras"
                    : "faltasEfetivasQtd"
                }
                name={
                  modoVisualizacao === "horas"
                    ? "Faltas Acumuladas (h)"
                    : "Faltas Registradas (Qtd)"
                }
                fill="#dc2626"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                cursor="pointer"
                onClick={(entry: any) => onSelecionarMes && onSelecionarMes(entry.monthKey)}
              >
                {dadosGrafico.map((entry) => (
                  <Cell
                    key={`cell-faltas-${entry.monthKey}`}
                    fill={mesSelecionado === entry.monthKey ? "#991b1b" : "#dc2626"}
                    stroke={mesSelecionado === entry.monthKey ? "#fca5a5" : undefined}
                    strokeWidth={mesSelecionado === entry.monthKey ? 2 : 0}
                  />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* 5. Painel Inferior de Interpretação e Tendências Pedagógicas/Administrativas */}
      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#192017] border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-300 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-neutral-800 dark:text-neutral-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Diagnóstico de Tendência da Equipe ({anoAtivo}):</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          {statsGerais.tendencia === "superavit" ? (
            <>
              A equipe da EMDRA apresenta um <strong>saldo geral superavitário (+{formatMinutes(statsGerais.saldoLiquidoMin)})</strong> no período, com a realização de horas extras e compensações superando o volume total de faltas com débito. A taxa de cobertura está em <strong>{statsGerais.taxaCobertura}%</strong>.
            </>
          ) : statsGerais.tendencia === "deficit" ? (
            <>
              A equipe da EMDRA acumula um <strong>déficit líquido de {formatMinutes(statsGerais.saldoLiquidoMin)}</strong> no período, indicando necessidade de agendamento de reposições e planejamento de sábados letivos para amortização do banco de horas.
            </>
          ) : (
            <>
              A equipe encontra-se em <strong>situação de equilíbrio operacional</strong> no banco de horas, com volume de horas extras equivalente às ausências apuradas.
            </>
          )}
        </p>
        <div className="flex items-center gap-3 pt-1 text-[10.5px] text-neutral-500 dark:text-neutral-400">
          <span>
            • Meses com saldo positivo: <strong>{statsGerais.mesesComSaldoPositivo}</strong>
          </span>
          <span>
            • Meses com saldo deficitário: <strong>{statsGerais.mesesComSaldoNegativo}</strong>
          </span>
          <span>
            • Dica: Clique em qualquer mês no gráfico para sincronizar o Painel.
          </span>
        </div>
      </div>
    </div>
  );
};
