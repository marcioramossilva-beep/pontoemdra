import React, { useState, useMemo } from "react";
import {
  AlertTriangle,
  Stethoscope,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  Printer,
  Download,
  CheckCircle2,
  FileText,
  UserCheck,
  Building2,
  Info,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { AppState, Funcionario } from "../types";
import { formatDateBR, getTodayISO } from "../utils/dateUtils";
import {
  calcularTabelaPericiaMedica,
  ServidorPericiaSummary,
  AfastamentoBloco,
  StatusPericia,
} from "../utils/periciaCalculations";

interface TabelaPericiaMedicaProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onSelectServidor?: (funcionario: Funcionario) => void;
}

export const TabelaPericiaMedica: React.FC<TabelaPericiaMedicaProps> = ({
  state,
  onShowToast,
  onSelectServidor,
}) => {
  const [anoFiltro, setAnoFiltro] = useState<number>(2026);
  const [filtroStatus, setFiltroStatus] = useState<"todos" | StatusPericia | "em_repouso">("todos");
  const [busca, setBusca] = useState<string>("");
  const [expandidoId, setExpandidoId] = useState<string | null>(null);

  const hoje = getTodayISO();

  // Executa o cálculo consolidado
  const stats = useMemo(() => {
    return calcularTabelaPericiaMedica(state, anoFiltro);
  }, [state, anoFiltro]);

  // Filtra os servidores por busca e status
  const servidoresFiltrados = useMemo(() => {
    return stats.servidores.filter((s) => {
      // Filtro de texto (nome, BM, cargo)
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const nomeOk = s.funcionario.nome.toLowerCase().includes(termo);
        const bmOk = (s.funcionario.matricula || "").toLowerCase().includes(termo);
        const cargoOk = (s.funcionario.cargo || "").toLowerCase().includes(termo);
        if (!nomeOk && !bmOk && !cargoOk) return false;
      }

      // Filtro de status
      if (filtroStatus === "em_repouso") {
        return s.emAfastamentoHoje;
      }
      if (filtroStatus !== "todos") {
        return s.statusPericia === filtroStatus;
      }

      return true;
    });
  }, [stats.servidores, busca, filtroStatus]);

  const toggleExpandir = (funcId: string) => {
    setExpandidoId((prev) => (prev === funcId ? null : funcId));
  };

  const handleImprimir = () => {
    window.print();
  };

  const handleExportarCSV = () => {
    try {
      const headers = [
        "BM",
        "Servidor",
        "Cargo",
        "Total_Dias_Ano",
        "Qtd_Atestados",
        "Status_Pericia",
        "Codigo_GESER",
        "Ultimo_Afastamento_Inicio",
        "Ultimo_Afastamento_Fim",
        "Ultimo_Afastamento_Dias",
        "Data_Retorno_Prevista",
        "Em_Repouso_Hoje",
      ];

      const rows = stats.servidores.map((s) => [
        `"${s.funcionario.matricula || ""}"`,
        `"${s.funcionario.nome}"`,
        `"${s.funcionario.cargo || ""}"`,
        s.totalDiasAno,
        s.totalAtestados,
        `"${s.statusPericia === "critico_pericia" ? "Encaminhar à Perícia (>15d)" : s.statusPericia === "atencao" ? "Atenção (8-15d)" : "Regular (≤7d)"}"`,
        `"${s.codigoGeserSugerido}"`,
        s.ultimoAfastamento ? s.ultimoAfastamento.dataInicio : "",
        s.ultimoAfastamento ? s.ultimoAfastamento.dataFim : "",
        s.ultimoAfastamento ? s.ultimoAfastamento.diasCorridos : 0,
        s.dataRetornoMaisRecente || "",
        s.emAfastamentoHoje ? "SIM" : "NAO",
      ]);

      const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `EMDRA_Acompanhamento_Pericia_Medica_${anoFiltro}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      onShowToast("sucesso", "Planilha de Perícia Médica exportada com sucesso!");
    } catch (err) {
      console.error("Erro ao exportar CSV:", err);
      onShowToast("erro", "Não foi possível gerar a planilha CSV.");
    }
  };

  return (
    <div id="tabela-pericia-medica-container" className="space-y-4">
      {/* Cabeçalho da Seção */}
      <div className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0 shadow-xs">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                  Acompanhamento de Afastamentos Contínuos e Perícia Médica
                </h2>
                <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-900">
                  Regra GESER / SME • Teto de 15 Dias
                </span>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Monitoramento legal de atestados médicos cumulativos no ano letivo de {anoFiltro} para encaminhamento oficial à Junta Médica Municipal.
              </p>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center gap-2 self-end sm:self-auto no-print">
            <button
              id="btn-imprimir-pericia"
              onClick={handleImprimir}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 dark:bg-[#252b21] hover:bg-neutral-200 dark:hover:bg-[#2d3528] text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Imprimir relatório formatado"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Imprimir</span>
            </button>
            <button
              id="btn-exportar-pericia-csv"
              onClick={handleExportarCSV}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#165131] hover:bg-[#103e25] text-white flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              title="Exportar planilha completa"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* 4 Cards de Indicadores Rápidos Interativos de Perícia */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {/* 1. Alerta Crítico (> 15 dias) */}
          <button
            id="btn-kpi-pericia-critico"
            type="button"
            onClick={() => setFiltroStatus("critico_pericia")}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-red-500/40 ${
              filtroStatus === "critico_pericia"
                ? "bg-red-50 dark:bg-red-950/50 border-red-400 ring-2 ring-red-400/40 shadow-xs"
                : "bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-900/60 hover:bg-red-50 hover:border-red-300"
            }`}
            title="Clique para filtrar servidores com mais de 15 dias de atestado acumulados (perícia obrigatória)"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Perícia Obrigatória
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-red-200/80 dark:bg-red-900/60 text-red-900 dark:text-red-200 font-bold">
                &gt; 15 dias
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono text-red-700 dark:text-red-300 mt-1">
              {stats.totalCriticosPericia}
            </p>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-red-600 dark:text-red-400 truncate">
                {stats.totalCriticosPericia === 1 ? "exige encaminhamento" : "exigem encaminhamento"}
              </span>
              <span className="text-[10px] font-bold text-red-700 dark:text-red-300 group-hover:underline shrink-0">
                Ver casos →
              </span>
            </div>
          </button>

          {/* 2. Em Atenção (8 a 15 dias) */}
          <button
            id="btn-kpi-pericia-atencao"
            type="button"
            onClick={() => setFiltroStatus("atencao")}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
              filtroStatus === "atencao"
                ? "bg-amber-50 dark:bg-amber-950/50 border-amber-400 ring-2 ring-amber-400/40 shadow-xs"
                : "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60 hover:bg-amber-50 hover:border-amber-300"
            }`}
            title="Clique para filtrar servidores em zona de atenção (8 a 15 dias de atestado)"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Zona de Atenção
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold">
                8 a 15 dias
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono text-amber-700 dark:text-amber-300 mt-1">
              {stats.totalEmAtencao}
            </p>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-amber-600 dark:text-amber-400 truncate">
                próximos do limite
              </span>
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 group-hover:underline shrink-0">
                Ver casos →
              </span>
            </div>
          </button>

          {/* 3. Em Repouso Médico Hoje */}
          <button
            id="btn-kpi-pericia-repouso-hoje"
            type="button"
            onClick={() => setFiltroStatus("em_repouso")}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
              filtroStatus === "em_repouso"
                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 ring-2 ring-emerald-400/40 shadow-xs"
                : "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60 hover:bg-emerald-50 hover:border-emerald-300"
            }`}
            title="Clique para filtrar apenas os servidores que estão de atestado médico hoje"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Em Repouso Hoje
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 font-bold">
                Ativo
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300 mt-1">
              {stats.totalServidoresEmRepousoHoje}
            </p>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate">
                atestado vigente hoje
              </span>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 group-hover:underline shrink-0">
                Ver lista →
              </span>
            </div>
          </button>

          {/* 4. Total de Dias de Afastamento Concedidos */}
          <button
            id="btn-kpi-pericia-todos"
            type="button"
            onClick={() => setFiltroStatus("todos")}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#165131]/40 ${
              filtroStatus === "todos"
                ? "bg-neutral-100 dark:bg-neutral-800 border-neutral-400 ring-2 ring-neutral-400/40 shadow-xs"
                : "bg-neutral-50 dark:bg-[#252b21] border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 hover:border-neutral-300"
            }`}
            title="Clique para limpar os filtros e ver todos os servidores afastados"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Dias Abonados
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-bold">
                Ano {anoFiltro}
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono text-neutral-900 dark:text-neutral-100 mt-1">
              {stats.totalDiasAfastamentoGeral} <span className="text-xs font-normal">dias</span>
            </p>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {stats.totalServidoresComAfastamento} servidores afastados
              </span>
              <span className="text-[10px] font-bold text-neutral-700 dark:text-neutral-300 group-hover:underline shrink-0">
                Ver todos →
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white dark:bg-[#1e221b] p-3 sm:p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Campo de Busca */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            id="input-busca-pericia"
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome do servidor, BM ou cargo..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#165131]"
          />
        </div>

        {/* Filtro por Status */}
        <div className="flex items-center gap-2 flex-wrap">
          <label htmlFor="select-status-pericia" className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
            Filtrar:
          </label>
          <select
            id="select-status-pericia"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value as any)}
            className="py-2 px-3 text-xs font-medium rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
          >
            <option value="todos">Todos os Afastados ({stats.servidores.length})</option>
            <option value="critico_pericia">🚨 Perícia Obrigatória &gt; 15 dias ({stats.totalCriticosPericia})</option>
            <option value="atencao">⚠️ Zona de Atenção 8-15 dias ({stats.totalEmAtencao})</option>
            <option value="em_repouso">🏥 Em Repouso Hoje ({stats.totalServidoresEmRepousoHoje})</option>
            <option value="regular">✅ Regular ≤ 7 dias ({stats.totalRegulares})</option>
          </select>
        </div>
      </div>

      {/* Tabela Principal */}
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table id="tabela-pericia-medica" className="w-full text-left text-xs border-collapse">
            <thead className="bg-neutral-100/90 dark:bg-[#252b21] text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 px-3.5">Servidor / Matrícula</th>
                <th className="py-3 px-3 text-center">Dias no Ano</th>
                <th className="py-3 px-3 text-center">Teto 15 Dias</th>
                <th className="py-3 px-3 text-center">Enquadramento Perícia</th>
                <th className="py-3 px-3">Último Afastamento</th>
                <th className="py-3 px-3 text-center">Situação Atual</th>
                <th className="py-3 px-3.5 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {servidoresFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-400 dark:text-neutral-500 italic">
                    Nenhum servidor encontrado com os critérios selecionados.
                  </td>
                </tr>
              ) : (
                servidoresFiltrados.map((item) => {
                  const isExpandido = expandidoId === item.funcionario.id;
                  const pctTeto = Math.min(100, Math.round((item.totalDiasAno / 15) * 100));

                  return (
                    <React.Fragment key={`linha-pericia-${item.funcionario.id}`}>
                      <tr
                        id={`row-pericia-${item.funcionario.id}`}
                        className={`transition-colors hover:bg-neutral-50/80 dark:hover:bg-[#262d22]/50 ${
                          item.statusPericia === "critico_pericia"
                            ? "bg-red-50/30 dark:bg-red-950/15"
                            : item.statusPericia === "atencao"
                            ? "bg-amber-50/20 dark:bg-amber-950/10"
                            : ""
                        }`}
                      >
                        {/* 1. Servidor e BM */}
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-2">
                            <div>
                              <div className="font-bold text-sm text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                                <span>{item.funcionario.nome}</span>
                                {item.emAfastamentoHoje && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Em repouso médico hoje" />
                                )}
                              </div>
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-2 mt-0.5">
                                <span className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.2 rounded font-semibold text-neutral-700 dark:text-neutral-300">
                                  BM {item.funcionario.matricula || "S/M"}
                                </span>
                                <span>•</span>
                                <span>{item.funcionario.cargo || "Servidor"}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 2. Total de Dias no Ano */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`font-mono text-base font-black ${
                              item.statusPericia === "critico_pericia"
                                ? "text-red-700 dark:text-red-400"
                                : item.statusPericia === "atencao"
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-neutral-800 dark:text-neutral-200"
                            }`}
                          >
                            {item.totalDiasAno}
                          </span>
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block">
                            {item.totalAtestados} {item.totalAtestados === 1 ? "atestado" : "atestados"}
                          </span>
                        </td>

                        {/* 3. Barra de Progresso Rumo ao Teto de 15 Dias */}
                        <td className="py-3 px-3 text-center min-w-[110px]">
                          <div className="space-y-1">
                            <div className="w-full bg-neutral-200 dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  item.totalDiasAno > 15
                                    ? "bg-red-600"
                                    : item.totalDiasAno >= 8
                                    ? "bg-amber-500"
                                    : "bg-[#2e7d32]"
                                }`}
                                style={{ width: `${pctTeto}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 block">
                              {item.totalDiasAno > 15
                                ? `Excedeu em +${item.totalDiasAno - 15}d`
                                : `Faltam ${item.diasParaLimitePericia}d p/ 16d`}
                            </span>
                          </div>
                        </td>

                        {/* 4. Enquadramento Perícia / Código GESER */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {item.statusPericia === "critico_pericia" ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-100 dark:bg-red-950/80 text-red-800 dark:text-red-200 border border-red-300 dark:border-red-800 flex items-center gap-1 shadow-2xs">
                                <ShieldAlert className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0" />
                                Perícia Obrigatória
                              </span>
                              <span className="text-[9px] font-mono text-red-700 dark:text-red-400 mt-0.5 font-bold">
                                Código 0516 (GESER)
                              </span>
                            </div>
                          ) : item.statusPericia === "atencao" ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                Zona de Atenção
                              </span>
                              <span className="text-[9px] text-amber-700 dark:text-amber-400 mt-0.5">
                                Monitorar próximos
                              </span>
                            </div>
                          ) : (
                            <div className="inline-flex flex-col items-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                Dispensada Perícia
                              </span>
                              <span className="text-[9px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                Código 0538 (≤ 7 dias)
                              </span>
                            </div>
                          )}
                        </td>

                        {/* 5. Último Afastamento */}
                        <td className="py-3 px-3">
                          {item.ultimoAfastamento ? (
                            <div>
                              <div className="font-mono font-bold text-neutral-800 dark:text-neutral-200 text-xs">
                                {formatDateBR(item.ultimoAfastamento.dataInicio)}
                                {item.ultimoAfastamento.dataInicio !== item.ultimoAfastamento.dataFim && (
                                  <> a {formatDateBR(item.ultimoAfastamento.dataFim)}</>
                                )}
                                <span className="ml-1 text-[11px] font-normal text-neutral-500 dark:text-neutral-400">
                                  ({item.ultimoAfastamento.diasCorridos} {item.ultimoAfastamento.diasCorridos === 1 ? "dia" : "dias"})
                                  {item.ultimoAfastamento.substituto && (
                                    <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-[9px] uppercase border border-emerald-200 dark:border-emerald-900">
                                      Subst: {item.ultimoAfastamento.substituto}
                                    </span>
                                  )}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate max-w-[220px]">
                                {item.ultimoAfastamento.observacao}
                              </p>
                            </div>
                          ) : (
                            <span className="text-neutral-400 italic">Sem registros</span>
                          )}
                        </td>

                        {/* 6. Situação Atual e Retorno */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {item.emAfastamentoHoje ? (
                            <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center gap-1">
                              <Clock className="w-3 h-3 text-emerald-600" />
                              Em Repouso (volta {item.dataRetornoMaisRecente ? formatDateBR(item.dataRetornoMaisRecente) : ""})
                            </span>
                          ) : item.dataRetornoMaisRecente ? (
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                              <span className="text-[10px] text-neutral-400 block">Retornou em:</span>
                              <span className="font-mono font-bold">{formatDateBR(item.dataRetornoMaisRecente)}</span>
                            </div>
                          ) : (
                            <span className="text-neutral-400">-</span>
                          )}
                        </td>

                        {/* 7. Ações: Expandir Histórico */}
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <button
                            id={`btn-expandir-pericia-${item.funcionario.id}`}
                            onClick={() => toggleExpandir(item.funcionario.id)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 text-xs ${
                              isExpandido
                                ? "bg-[#165131] text-white font-bold"
                                : "bg-neutral-100 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2e3629]"
                            }`}
                            title={isExpandido ? "Recolher detalhes" : "Ver histórico detalhado de atestados"}
                          >
                            <span>{isExpandido ? "Ocultar" : "Histórico"}</span>
                            {isExpandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      </tr>

                      {/* Linha Expandida com a Relação Completa de Atestados do Servidor */}
                      {isExpandido && (
                        <tr className="bg-neutral-50/90 dark:bg-[#1a1f18] border-b border-neutral-200 dark:border-neutral-800">
                          <td colSpan={7} className="p-4">
                            <div className="space-y-3 bg-white dark:bg-[#22281e] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xs">
                              <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
                                <div className="flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
                                  <h4 className="font-bold text-xs text-neutral-900 dark:text-neutral-100">
                                    Histórico Completo de Afastamentos de {item.funcionario.nome} ({item.blocosAfastamento.length} ocorrências)
                                  </h4>
                                </div>
                                {item.statusPericia === "critico_pericia" && (
                                  <div className="text-[11px] font-bold text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-950/60 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 flex items-center gap-1.5">
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    <span>Requer Comunicação Interna e Encaminhamento à GESER</span>
                                  </div>
                                )}
                              </div>

                              {/* Tabela Interna de Atestados */}
                              <div className="overflow-x-auto rounded-lg border border-neutral-100 dark:border-neutral-800">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-neutral-100 dark:bg-[#1a1f18] text-[10px] uppercase font-bold text-neutral-500">
                                    <tr>
                                      <th className="py-2 px-3">Período</th>
                                      <th className="py-2 px-2 text-center">Duração</th>
                                      <th className="py-2 px-3">Código GESER</th>
                                      <th className="py-2 px-3">Substituto</th>
                                      <th className="py-2 px-3">Motivo / Observação Informada</th>
                                      <th className="py-2 px-3 text-center">Retorno Previsto</th>
                                      <th className="py-2 px-3 text-center">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                                    {item.blocosAfastamento.map((bloco, bIdx) => (
                                      <tr key={bloco.id || bIdx} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30">
                                        <td className="py-2 px-3 font-mono font-bold text-neutral-800 dark:text-neutral-200">
                                          {formatDateBR(bloco.dataInicio)}
                                          {bloco.dataInicio !== bloco.dataFim && <> a {formatDateBR(bloco.dataFim)}</>}
                                        </td>
                                        <td className="py-2 px-2 text-center font-mono font-bold text-neutral-700 dark:text-neutral-300">
                                          {bloco.diasCorridos} {bloco.diasCorridos === 1 ? "dia" : "dias"}
                                        </td>
                                        <td className="py-2 px-3">
                                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                                            {bloco.codigoGeser}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-neutral-800 dark:text-neutral-200 font-medium">
                                          {bloco.substituto || <span className="text-neutral-400">-</span>}
                                        </td>
                                        <td className="py-2 px-3 text-neutral-700 dark:text-neutral-300">
                                          {bloco.observacao || "Atestado médico abonado"}
                                        </td>
                                        <td className="py-2 px-3 text-center font-mono text-neutral-600 dark:text-neutral-400">
                                          {formatDateBR(bloco.dataRetornoPrevista)}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                          {bloco.emCurso ? (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                              Em Curso
                                            </span>
                                          ) : (
                                            <span className="text-[10px] text-neutral-400">Concluído</span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Nota Explicativa e Regras Oficiais GESER */}
      <div className="bg-[#f2f7f3] dark:bg-[#192419] p-4 rounded-2xl border border-[#c4e4c4] dark:border-[#2b4f31] text-xs space-y-2 text-[#1b5028] dark:text-[#a0ddb1]">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Info className="w-4 h-4 shrink-0" />
          <span>Diretrizes de Perícia Médica e Licenças de Saúde (GESER / Prefeitura Municipal)</span>
        </div>
        <ul className="list-disc list-inside space-y-1 text-[11px] opacity-90">
          <li>
            <strong>Código 0538 (Dispensada de Perícia):</strong> Atestados médicos de até 3 ou 4 dias, abonados administrativamente pela escola mediante entrega na secretaria.
          </li>
          <li>
            <strong>Código 0516 (Licença Médica GESER):</strong> Atestados de mais de 15 dias corridos ou quando o servidor acumula mais de 15 dias de afastamento pelo mesmo motivo ou no mesmo ano letivo.
          </li>
          <li>
            <strong>Obrigatoriedade de Encaminhamento:</strong> Servidores com alerta vermelho <em>(&gt; 15 dias)</em> devem ser orientados a agendar perícia presencial ou teleperícia para validação da licença perante a Secretaria Municipal de Educação.
          </li>
        </ul>
      </div>
    </div>
  );
};
