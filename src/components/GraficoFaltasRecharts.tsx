import React, { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from "recharts";
import { AlertTriangle, TrendingUp, Calendar, Zap, Layers, Info } from "lucide-react";
import { ConsolidadoMesAno } from "../utils/calculations";

interface GraficoFaltasRechartsProps {
  consolidadoMeses: ConsolidadoMesAno[];
  ano?: number;
  mesSelecionado?: string;
  onSelecionarMes?: (monthKey: string) => void;
}

type TipoMetricaGrafico = "faltas" | "empilhado" | "todas_ausencias";

export const GraficoFaltasRecharts: React.FC<GraficoFaltasRechartsProps> = ({
  consolidadoMeses,
  ano = 2026,
  mesSelecionado,
  onSelecionarMes,
}) => {
  const [tipoMetrica, setTipoMetrica] = useState<TipoMetricaGrafico>("empilhado");

  // Nomes dos 12 meses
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

  // Prepara dados mensais ordenados de janeiro a dezembro
  const dadosGrafico = useMemo(() => {
    const mapaMeses = new Map<string, ConsolidadoMesAno>();
    consolidadoMeses
      .filter((m) => m.year === ano)
      .forEach((m) => {
        mapaMeses.set(m.monthKey, m);
      });

    // Mês atual é 9 (Setembro) para 2026
    const mesMaximo = 9;

    return nomesMeses
      .filter((m) => m.num <= mesMaximo)
      .map((m) => {
        const monthKey = `${ano}-${String(m.num).padStart(2, "0")}`;
        const item = mapaMeses.get(monthKey);

        const faltasNaoAbonadas = item?.totalFaltas || 0;
        const faltasAssumidas = item?.totalFaltasAssumidas || 0;
        const totalFaltas = faltasNaoAbonadas + faltasAssumidas;
        const atestados = item?.totalAtestados || 0;
        const atrasos = item?.totalAtrasos || 0;
        const totalAusencias = item?.totalAusencias || 0;
        const servidoresAfetados = item?.servidoresComAusencia || 0;

        return {
          monthKey,
          mesNum: m.num,
          sigla: m.sigla,
          nomeCompleto: m.nome,
          rotulo: `${m.sigla}/${String(ano).slice(2)}`,
          faltasNaoAbonadas,
          faltasAssumidas,
          totalFaltas,
          atestados,
          atrasos,
          totalAusencias,
          servidoresAfetados,
          saldoMin: item?.saldoMin || 0,
          temRegistros: !!item && totalAusencias > 0,
        };
      });
  }, [consolidadoMeses, ano]);

  // Identificação do pico de faltas e estatísticas gerais
  const statsGrafico = useMemo(() => {
    let totalFaltasAno = 0;
    let totalAtestadosAno = 0;
    let totalAusenciasAno = 0;
    let mesPicoFaltas = dadosGrafico[0];
    let mesPicoAusencias = dadosGrafico[0];
    let mesesComDados = 0;

    dadosGrafico.forEach((d) => {
      totalFaltasAno += d.totalFaltas;
      totalAtestadosAno += d.atestados;
      totalAusenciasAno += d.totalAusencias;

      if (d.temRegistros) {
        mesesComDados++;
      }

      if (d.totalFaltas > (mesPicoFaltas?.totalFaltas || 0)) {
        mesPicoFaltas = d;
      }
      if (d.totalAusencias > (mesPicoAusencias?.totalAusencias || 0)) {
        mesPicoAusencias = d;
      }
    });

    const mediaFaltasMes =
      mesesComDados > 0 ? Math.round((totalFaltasAno / mesesComDados) * 10) / 10 : 0;
    const mediaAusenciasMes =
      mesesComDados > 0 ? Math.round((totalAusenciasAno / mesesComDados) * 10) / 10 : 0;

    return {
      totalFaltasAno,
      totalAtestadosAno,
      totalAusenciasAno,
      mesPicoFaltas,
      mesPicoAusencias,
      mediaFaltasMes,
      mediaAusenciasMes,
    };
  }, [dadosGrafico]);

  // Custom Tooltip com informações ricas
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isPico = data.monthKey === statsGrafico.mesPicoFaltas?.monthKey;

      return (
        <div className="bg-white dark:bg-[#1e221b] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xl text-xs space-y-2 min-w-[200px]">
          <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
            <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {data.nomeCompleto} de {ano}
              </span>
            </span>
            {isPico && (
              <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black uppercase tracking-wider animate-pulse">
                Pico de Faltas
              </span>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#b84a28]" />
                <span>Faltas (Débito):</span>
              </span>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {data.faltasNaoAbonadas}
              </span>
            </div>

            {data.faltasAssumidas > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span>Faltas Assumidas:</span>
                </span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                  {data.faltasAssumidas}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2e7d32]" />
                <span>Atestados Médicos:</span>
              </span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {data.atestados}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-neutral-100 dark:border-neutral-800 font-bold">
              <span className="text-neutral-800 dark:text-neutral-200">Total de Ausências:</span>
              <span className="font-mono text-sm text-neutral-900 dark:text-white">
                {data.totalAusencias}
              </span>
            </div>

            <div className="text-[10px] text-neutral-400 pt-0.5">
              {data.servidoresAfetados} servidores com afastamento/falta
            </div>
          </div>

          {onSelecionarMes && (
            <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium italic text-center pt-1 border-t border-neutral-100 dark:border-neutral-800">
              Clique para filtrar este mês no painel
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div
      id="grafico-faltas-recharts-container"
      className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-4"
    >
      {/* Cabeçalho do Gráfico */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-[#b84a28] dark:text-[#f0896e]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                Evolução Mensal de Faltas & Picos de Ausência ({ano})
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Identificação de sazonalidade, concentração de faltas e atestados médicos na EMDRA
              </p>
            </div>
          </div>
        </div>

        {/* Controles de visualização de métricas */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto bg-neutral-100 dark:bg-[#252b21] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setTipoMetrica("empilhado")}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              tipoMetrica === "empilhado"
                ? "bg-[#165131] text-white shadow-xs"
                : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Faltas + Atestados
          </button>
          <button
            type="button"
            onClick={() => setTipoMetrica("faltas")}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              tipoMetrica === "faltas"
                ? "bg-[#165131] text-white shadow-xs"
                : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Apenas Faltas
          </button>
          <button
            type="button"
            onClick={() => setTipoMetrica("todas_ausencias")}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              tipoMetrica === "todas_ausencias"
                ? "bg-[#165131] text-white shadow-xs"
                : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Total de Ausências
          </button>
        </div>
      </div>

      {/* Badges de Destaque e Identificação de Pico */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
        {/* Card 1: Destaque do Pico Máximo */}
        <div className="p-2.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-rose-800 dark:text-rose-300 text-[10px] font-bold uppercase tracking-wider">
            <span>Pico de Faltas</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-rose-900 dark:text-rose-200">
              {statsGrafico.mesPicoFaltas?.nomeCompleto || "—"}
            </span>
            <span className="text-xs font-bold font-mono text-rose-700 dark:text-rose-400">
              ({statsGrafico.mesPicoFaltas?.totalFaltas || 0} faltas)
            </span>
          </div>
          <span className="text-[10px] text-rose-600/80 dark:text-rose-400/80 block mt-0.5">
            Mês de maior incidência no ano
          </span>
        </div>

        {/* Card 2: Média Mensal */}
        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-800">
          <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Média por Mês
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-neutral-900 dark:text-white font-mono">
              {statsGrafico.mediaFaltasMes}
            </span>
            <span className="text-xs text-neutral-500">faltas / mês</span>
          </div>
          <span className="text-[10px] text-neutral-400 block mt-0.5">
            {statsGrafico.mediaAusenciasMes} ausências totais/mês
          </span>
        </div>

        {/* Card 3: Total de Faltas no Ano */}
        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-800">
          <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Total Faltas (2026)
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-neutral-900 dark:text-white font-mono">
              {statsGrafico.totalFaltasAno}
            </span>
            <span className="text-xs text-neutral-500">ocorrências</span>
          </div>
          <span className="text-[10px] text-neutral-400 block mt-0.5">
            Acumulado de Fev a Set/2026
          </span>
        </div>

        {/* Card 4: Total de Atestados no Ano */}
        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            Atestados Médicos
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-emerald-800 dark:text-emerald-300 font-mono">
              {statsGrafico.totalAtestadosAno}
            </span>
            <span className="text-xs text-emerald-600">abonadas</span>
          </div>
          <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 block mt-0.5">
            {statsGrafico.totalAusenciasAno} ausências globais
          </span>
        </div>
      </div>

      {/* Gráfico Recharts de Barras com Suporte a Temas e Rolagem Responsiva */}
      <div className="w-full h-72 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={dadosGrafico}
            margin={{ top: 15, right: 15, left: -15, bottom: 5 }}
            onClick={(state: any) => {
              if (state && state.activePayload && state.activePayload.length && onSelecionarMes) {
                const monthKey = state.activePayload[0].payload?.monthKey;
                if (monthKey) {
                  onSelecionarMes(monthKey);
                }
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} vertical={false} />
            <XAxis
              dataKey="sigla"
              stroke="#64748b"
              tick={{ fontSize: 11, fontWeight: 600 }}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
            />
            <YAxis
              stroke="#64748b"
              allowDecimals={false}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: "8px", fontSize: "11px" }}
              formatter={(value) => {
                if (value === "faltasNaoAbonadas") return "Faltas Não Abonadas (Débito)";
                if (value === "faltasAssumidas") return "Faltas Assumidas";
                if (value === "atestados") return "Atestados Médicos (Abonadas)";
                if (value === "totalFaltas") return "Total de Faltas";
                if (value === "totalAusencias") return "Total Geral de Ausências";
                return value;
              }}
            />

            {/* Linha de Referência da Média Anual de Faltas */}
            {statsGrafico.mediaFaltasMes > 0 && (
              <ReferenceLine
                y={statsGrafico.mediaFaltasMes}
                stroke="#f97316"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Média: ${statsGrafico.mediaFaltasMes}`,
                  position: "insideTopRight",
                  fill: "#ea580c",
                  fontSize: 10,
                  fontWeight: "bold",
                }}
              />
            )}

            {tipoMetrica === "empilhado" && (
              <>
                <Bar
                  dataKey="faltasNaoAbonadas"
                  name="faltasNaoAbonadas"
                  stackId="a"
                  fill="#b84a28"
                  radius={[0, 0, 0, 0]}
                  cursor="pointer"
                >
                  {dadosGrafico.map((entry) => {
                    const isPico = entry.monthKey === statsGrafico.mesPicoFaltas?.monthKey;
                    const isSelected = entry.monthKey === mesSelecionado;
                    return (
                      <Cell
                        key={`cell-faltas-${entry.monthKey}`}
                        fill={isPico ? "#dc2626" : isSelected ? "#991b1b" : "#b84a28"}
                        stroke={isSelected ? "#165131" : undefined}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="atestados"
                  name="atestados"
                  stackId="a"
                  fill="#2e7d32"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                />
              </>
            )}

            {tipoMetrica === "faltas" && (
              <Bar
                dataKey="totalFaltas"
                name="totalFaltas"
                fill="#b84a28"
                radius={[6, 6, 0, 0]}
                cursor="pointer"
              >
                {dadosGrafico.map((entry) => {
                  const isPico = entry.monthKey === statsGrafico.mesPicoFaltas?.monthKey;
                  const isSelected = entry.monthKey === mesSelecionado;
                  return (
                    <Cell
                      key={`cell-total-faltas-${entry.monthKey}`}
                      fill={isPico ? "#dc2626" : isSelected ? "#991b1b" : "#b84a28"}
                      stroke={isSelected ? "#165131" : undefined}
                      strokeWidth={isSelected ? 2 : 0}
                    />
                  );
                })}
              </Bar>
            )}

            {tipoMetrica === "todas_ausencias" && (
              <Bar
                dataKey="totalAusencias"
                name="totalAusencias"
                fill="#0284c7"
                radius={[6, 6, 0, 0]}
                cursor="pointer"
              >
                {dadosGrafico.map((entry) => {
                  const isPico = entry.monthKey === statsGrafico.mesPicoAusencias?.monthKey;
                  const isSelected = entry.monthKey === mesSelecionado;
                  return (
                    <Cell
                      key={`cell-ausencias-${entry.monthKey}`}
                      fill={isPico ? "#7c3aed" : isSelected ? "#0369a1" : "#0284c7"}
                      stroke={isSelected ? "#165131" : undefined}
                      strokeWidth={isSelected ? 2 : 0}
                    />
                  );
                })}
              </Bar>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Rodapé Informativo */}
      <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 pt-1 border-t border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <span>
            Dica: clique em qualquer barra para sincronizar e filtrar o balanço daquele mês no painel geral.
          </span>
        </div>
        {mesSelecionado && (
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Mês ativo: {mesSelecionado}
          </span>
        )}
      </div>
    </div>
  );
};
