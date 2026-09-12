import React, { useState, useMemo } from "react";
import {
  Users,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Printer,
  Stethoscope,
  Briefcase,
  AlertCircle,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import { AppState, Funcionario } from "../types";
import { addDaysUTC, formatDateBR, getTodayISO } from "../utils/dateUtils";
import {
  calcularAusentesDoDia,
  ProfessorAusenteDia,
  ProfessorAtrasadoDia,
} from "../utils/ausenciasDoDiaCalculations";

interface PainelAusentesHojeProps {
  state: AppState;
  onNavegarParaRegistro?: (dataInicial?: string) => void;
  onSelecionarServidor?: (funcionarioId: string) => void;
  onAbrirVisaoCompleta?: () => void;
  modoCompacto?: boolean;
}

export const PainelAusentesHoje: React.FC<PainelAusentesHojeProps> = ({
  state,
  onNavegarParaRegistro,
  onSelecionarServidor,
  onAbrirVisaoCompleta,
  modoCompacto = false,
}) => {
  const hojeISO = getTodayISO();
  const [dataSelecionada, setDataSelecionada] = useState<string>(hojeISO);
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");

  // Dados calculados para a data selecionada
  const resumo = useMemo(
    () => calcularAusentesDoDia(state, dataSelecionada),
    [state, dataSelecionada]
  );

  // Navegação de datas
  const irParaOntem = () => {
    setDataSelecionada(addDaysUTC(dataSelecionada, -1));
  };

  const irParaHoje = () => {
    setDataSelecionada(hojeISO);
  };

  const irParaAmanha = () => {
    setDataSelecionada(addDaysUTC(dataSelecionada, 1));
  };

  // Filtragem dos professores
  const professoresFiltrados = useMemo(() => {
    return resumo.professoresAusentes.filter((p) => {
      const passaTurno =
        filtroTurno === "todos" ||
        p.turno.toLowerCase() === filtroTurno.toLowerCase();

      let passaTipo = true;
      if (filtroTipo === "atestados") {
        passaTipo =
          p.tipoAusencia === "atestado_medico" ||
          p.tipoAusencia === "licenca_geser";
      } else if (filtroTipo === "faltas") {
        passaTipo = p.tipoAusencia === "falta_injustificada";
      } else if (filtroTipo === "outras") {
        passaTipo =
          p.tipoAusencia !== "atestado_medico" &&
          p.tipoAusencia !== "licenca_geser" &&
          p.tipoAusencia !== "falta_injustificada";
      }

      return passaTurno && passaTipo;
    });
  }, [resumo.professoresAusentes, filtroTurno, filtroTipo]);

  const handleImprimir = () => {
    window.print();
  };

  // -------------------------------------------------------------
  // MODO COMPACTO (WIDGET NO TOPO DO PAINEL GERAL)
  // -------------------------------------------------------------
  if (modoCompacto) {
    return (
      <div
        id="widget-ausencias-hoje-compacto"
        className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                resumo.totalAusentes > 0
                  ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                  : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
              }`}
            >
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                  Professores Ausentes Hoje
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f]">
                  {resumo.dataExtenso}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Acompanhamento em tempo real da presença docente para organização escolar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-extrabold px-3 py-1 rounded-xl flex items-center gap-1.5 ${
                resumo.totalAusentes > 0
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-emerald-600 text-white shadow-xs"
              }`}
            >
              {resumo.totalAusentes > 0 ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    {resumo.totalAusentes}{" "}
                    {resumo.totalAusentes === 1
                      ? "professor ausente"
                      : "professores ausentes"}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>100% Presentes</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Lista rápida de quem está ausente hoje */}
        {resumo.totalAusentes === 0 ? (
          <div className="py-3 px-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Excelente! Nenhum professor ou servidor possui ausência registrada para a data de hoje.
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {resumo.professoresAusentes.map((prof) => (
                <div
                  key={prof.funcionario.id}
                  className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-2.5 hover:border-[#165131]/50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-neutral-900 dark:text-neutral-100 truncate">
                        {prof.funcionario.nome}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                        {prof.turno}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                      {prof.funcionario.cargo || "Professor"} • BM: {prof.funcionario.bm || "S/N"}
                    </p>
                    <p className="text-[10px] font-medium text-amber-700 dark:text-amber-400 truncate mt-0.5">
                      {prof.tipoDescricao}: {prof.motivo}
                    </p>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                      prof.abonada
                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                        : "bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300"
                    }`}
                  >
                    {prof.abonada ? "Abonada" : "Débito"}
                  </span>
                </div>
              ))}
            </div>

            {resumo.totalAtrasos > 0 && (
              <div className="p-2 rounded-xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 flex items-center gap-2 text-[11px] text-orange-800 dark:text-orange-300">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <strong>{resumo.totalAtrasos}</strong> servidor(es) com chegada tardia / atraso hoje:{" "}
                  {resumo.professoresAtrasados
                    .map((a) => `${a.funcionario.nome} (${a.minutosAtraso}min)`)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Rodapé do widget com atalho para a visão completa */}
        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {resumo.totalAusentes === 0
              ? "Sem demandas de substituição hoje"
              : `${resumo.totalAusentes} substituição(ões) necessária(s)`}
          </span>
          {onAbrirVisaoCompleta && (
            <button
              type="button"
              onClick={onAbrirVisaoCompleta}
              className="text-xs font-bold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Ver Relação Completa & Folha de Substituições</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // MODO COMPLETO (VISÃO DEDICADA "AUSÊNCIAS DE HOJE")
  // -------------------------------------------------------------
  return (
    <div id="painel-ausencias-hoje-completo" className="space-y-4">
      {/* Barra de Controle de Data e Ações Rápidas */}
      <div className="bg-white dark:bg-[#1e221b] p-3.5 sm:p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-3 no-print">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 flex items-center justify-center text-[#165131] dark:text-[#7ad48f] shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-serif text-neutral-900 dark:text-neutral-100 leading-tight">
                Visualização Diária de Ausências Docentes
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Controle exato de quem faltou, atestados médicos e necessidade de substituição
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Navegador de Dias */}
            <div className="flex items-center bg-neutral-100 dark:bg-[#252b21] p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 shrink-0">
              <button
                type="button"
                onClick={irParaOntem}
                title="Dia anterior"
                className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={irParaHoje}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  resumo.ehHoje
                    ? "bg-[#165131] text-white shadow-2xs"
                    : "text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-[#1e221b]"
                }`}
              >
                Hoje
              </button>

              <button
                type="button"
                onClick={irParaAmanha}
                title="Dia seguinte"
                className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Input Seletor de Data Direta */}
            <input
              type="date"
              value={dataSelecionada}
              onChange={(e) => setDataSelecionada(e.target.value)}
              className="py-1.5 px-2.5 text-xs font-mono rounded-xl bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
            />

            {/* Botão Imprimir Folha do Dia */}
            <button
              type="button"
              onClick={handleImprimir}
              className="px-3 py-1.5 bg-neutral-100 dark:bg-[#252b21] hover:bg-neutral-200 dark:hover:bg-[#2e3629] text-neutral-700 dark:text-neutral-200 text-xs font-semibold rounded-xl border border-neutral-200 dark:border-neutral-700 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              title="Imprimir quadro de ausências e substituições"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Imprimir</span>
            </button>

            {onNavegarParaRegistro && (
              <button
                type="button"
                onClick={() => onNavegarParaRegistro(dataSelecionada)}
                className="px-3 py-1.5 bg-[#165131] hover:bg-[#103e25] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <span>+ Lançar Falta/Atestado</span>
              </button>
            )}
          </div>
        </div>

        {/* Data Formatada por Extenso */}
        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Data em Exibição:
            </span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f]">
              {resumo.dataExtenso}
            </span>
            {resumo.ehHoje && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white tracking-wider">
                Hoje
              </span>
            )}
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-3">
            <span>
              Manhã: <strong>{resumo.porTurno.manha}</strong>
            </span>
            <span>•</span>
            <span>
              Tarde: <strong>{resumo.porTurno.tarde}</strong>
            </span>
            <span>•</span>
            {resumo.porTurno.noite > 0 && (
              <>
                <span>
                  Noite: <strong>{resumo.porTurno.noite}</strong>
                </span>
                <span>•</span>
              </>
            )}
            <span>
              Extensão: <strong>{resumo.porTurno.extensao}</strong>
            </span>
            {resumo.porTurno.integral > 0 && (
              <>
                <span>•</span>
                <span>
                  Integral: <strong>{resumo.porTurno.integral}</strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Cabeçalho de Impressão Oficial EMDRA (Só visível em impressão) */}
      <div className="hidden print:block text-center border-b pb-4 mb-4">
        <h1 className="text-xl font-bold font-serif">Escola Municipal Deputado Renato Azeredo</h1>
        <p className="text-sm font-semibold text-neutral-700">
          Quadro Diário de Professores e Servidores Ausentes • Gestão de Substituições
        </p>
        <p className="text-xs text-neutral-500 mt-1">
          Data de Referência: <strong>{resumo.dataExtenso}</strong> | Emissão:{" "}
          {new Date().toLocaleDateString("pt-BR")} às{" "}
          {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      {/* Cartões de Métricas do Dia */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Total Geral de Ausentes */}
        <div
          className={`p-3.5 rounded-2xl border shadow-2xs ${
            resumo.totalAusentes > 0
              ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/40 text-amber-900 dark:text-amber-200"
              : "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-200"
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">
            Total Ausentes Hoje
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono">
              {resumo.totalAusentes}
            </span>
            <span className="text-xs font-semibold opacity-80">
              {resumo.totalAusentes === 1 ? "servidor" : "servidores"}
            </span>
          </div>
          <span className="text-[10px] block mt-1 opacity-70">
            {resumo.totalAusentes === 0
              ? "Quadro 100% presente"
              : "Requer atenção pedagógica"}
          </span>
        </div>

        {/* Atestados Médicos / Licenças */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border border-[#c4e4c4] dark:border-[#2b4f31] shadow-2xs">
          <span className="text-[10px] uppercase font-bold tracking-wider text-[#2e7d32] dark:text-[#7ad48f] block">
            Atestados & Licenças
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-[#2e7d32] dark:text-[#7ad48f]">
              {resumo.totalAtestados}
            </span>
            <span className="text-xs font-semibold text-neutral-400">abonados</span>
          </div>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block mt-1">
            Com respaldo médico legal
          </span>
        </div>

        {/* Faltas Não Abonadas (Com débito) */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border border-[#ecc5b6] dark:border-[#5a2e21] shadow-2xs">
          <span className="text-[10px] uppercase font-bold tracking-wider text-[#b84a28] dark:text-[#f0896e] block">
            Faltas Não Abonadas
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
              {resumo.totalFaltasDebito}
            </span>
            <span className="text-xs font-semibold text-neutral-400">com débito</span>
          </div>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block mt-1">
            Geram desconto de jornada
          </span>
        </div>

        {/* Atrasos / Saídas */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border border-neutral-200/80 dark:border-neutral-800 shadow-2xs">
          <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 dark:text-neutral-400 block">
            Atrasos no Dia
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-neutral-800 dark:text-neutral-100">
              {resumo.totalAtrasos}
            </span>
            <span className="text-xs font-semibold text-neutral-400">ocorrências</span>
          </div>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block mt-1">
            Chegada tardia ou saída
          </span>
        </div>
      </div>

      {/* Barra de Filtros Internos (Turno e Tipo) */}
      <div className="bg-white dark:bg-[#1e221b] p-3 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs flex items-center justify-between flex-wrap gap-2 no-print">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Filtrar Turno:
          </span>
          {["todos", "manhã", "tarde", "noite", "integral", "extensão"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFiltroTurno(t)}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold capitalize transition-colors cursor-pointer ${
                filtroTurno === t
                  ? "bg-[#165131] text-white shadow-2xs"
                  : "bg-neutral-100 dark:bg-[#252b21] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2e3629]"
              }`}
            >
              {t === "todos" ? "Todos os Turnos" : t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Tipo:
          </span>
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="py-1 px-2.5 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
          >
            <option value="todos">Todos os Motivos</option>
            <option value="atestados">Apenas Atestados & Licenças</option>
            <option value="faltas">Apenas Faltas Não Abonadas</option>
            <option value="outras">Outras (Eleitoral / Luto)</option>
          </select>
        </div>
      </div>

      {/* Relação Detalhada de Professores Ausentes (QUAIS PROFESSORES ESTÃO AUSENTES) */}
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-800 dark:text-amber-300">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Relação Nominal dos Professores Ausentes
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Exibindo {professoresFiltrados.length} de {resumo.totalAusentes} registro(s) para{" "}
                {formatDateBR(dataSelecionada)}
              </p>
            </div>
          </div>

          <span className="text-xs font-mono font-bold text-neutral-500">
            Total: {professoresFiltrados.length}
          </span>
        </div>

        {professoresFiltrados.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-neutral-200">
                Nenhum professor ausente encontrado
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {filtroTurno !== "todos" || filtroTipo !== "todos"
                  ? "Nenhum resultado corresponde aos filtros selecionados. Tente alterar os filtros de turno ou tipo."
                  : `Não há faltas ou atestados lançados para ${resumo.dataExtenso}. Todos os servidores cadastrados constam como presentes.`}
              </p>
            </div>
            {resumo.ehHoje && onNavegarParaRegistro && (
              <button
                type="button"
                onClick={() => onNavegarParaRegistro(dataSelecionada)}
                className="mt-2 px-3.5 py-1.5 text-xs font-bold text-[#165131] dark:text-[#7ad48f] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Deseja registrar uma nova ausência para hoje?</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {professoresFiltrados.map((prof, idx) => (
              <div
                key={prof.funcionario.id + "-" + prof.registroId}
                className="p-4 hover:bg-neutral-50/80 dark:hover:bg-[#252b21]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-neutral-400">
                      #{String(idx + 1).padStart(2, "0")}
                    </span>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-neutral-100">
                      {prof.funcionario.nome}
                    </h4>

                    {/* Turno */}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        prof.turno === "Manhã"
                          ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                          : prof.turno === "Tarde"
                          ? "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300"
                          : prof.turno === "Extensão"
                          ? "bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300"
                          : "bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                      }`}
                    >
                      Turno {prof.turno}
                    </span>

                    {/* Status da Falta (Abonada vs Débito) */}
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        prof.abonada
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                          : "bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300"
                      }`}
                    >
                      {prof.abonada ? "Abonada (Sem Débito)" : "Não Abonada (Débito)"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-300 flex-wrap">
                    <span className="flex items-center gap-1 font-medium">
                      <Briefcase className="w-3.5 h-3.5 text-neutral-400" />
                      {prof.funcionario.cargo || "Professor / Especialista"}
                    </span>
                    <span>•</span>
                    <span className="font-mono text-neutral-500">
                      BM: {prof.funcionario.bm || "S/N"}
                    </span>
                    <span>•</span>
                    <span className="text-neutral-500">
                      Lotação: {prof.funcionario.lotacao || "EMDRA"}
                    </span>
                  </div>

                  {/* Motivo & Observação */}
                  <div className="p-2.5 rounded-xl bg-neutral-100/70 dark:bg-[#1a1d17] border border-neutral-200/60 dark:border-neutral-800 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
                      {prof.tipoAusencia === "atestado_medico" || prof.tipoAusencia === "licenca_geser" ? (
                        <Stethoscope className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                      )}
                      <span>{prof.tipoDescricao}</span>
                    </div>

                    <p className="text-neutral-600 dark:text-neutral-300 font-medium pl-5">
                      "{prof.motivo}"
                    </p>

                    {prof.diasAfastamentoInfo && (
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 pl-5">
                        Duração total do atestado: <strong>{prof.diasAfastamentoInfo}</strong>
                        {prof.dataRetornoPrevista && (
                          <span> • Retorno previsto: <strong>{prof.dataRetornoPrevista}</strong></span>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                {/* Bloco Lateral de Ação e Substituição */}
                <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-neutral-100 dark:border-neutral-800">
                  <div className="text-right">
                    {prof.substituto ? (
                      <div className="space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40 block">
                          Substituído por:
                        </span>
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block">
                          {prof.substituto}
                        </span>
                      </div>
                    ) : (
                      <>
                        <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200/60 dark:border-amber-800/40 block">
                          Requer Substituição
                        </span>
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block mt-0.5">
                          Coordenação Pedagógica
                        </span>
                      </>
                    )}
                  </div>

                  {onSelecionarServidor && (
                    <button
                      type="button"
                      onClick={() => onSelecionarServidor(prof.funcionario.id)}
                      className="text-xs font-semibold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center gap-1 cursor-pointer no-print"
                    >
                      <span>Ver Ficha / Saldo</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Seção Adicional: Atrasos Registrados no Dia */}
      {resumo.professoresAtrasados.length > 0 && (
        <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs p-4 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
            <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Chegadas Tardias e Atrasos Registrados no Dia ({resumo.professoresAtrasados.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {resumo.professoresAtrasados.map((atraso) => (
              <div
                key={atraso.registroId}
                className="p-3 rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-neutral-900 dark:text-neutral-100 truncate">
                    {atraso.funcionario.nome}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {atraso.funcionario.cargo || "Servidor"} • Turno {atraso.turno}
                  </p>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 truncate mt-0.5">
                    {atraso.motivo}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono font-bold text-xs text-orange-700 dark:text-orange-400 bg-orange-100 dark:bg-orange-950 px-2 py-0.5 rounded-lg border border-orange-200 dark:border-orange-800">
                    +{atraso.minutosAtraso} min
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assinaturas na Impressão */}
      <div className="hidden print:grid grid-cols-2 gap-10 mt-12 pt-8 text-center text-xs">
        <div className="border-t border-neutral-400 pt-2">
          <p className="font-bold">Coordenação Pedagógica / Gestão de Turmas</p>
          <p className="text-neutral-500">EMDRA • Responsável pela Distribuição de Substituições</p>
        </div>
        <div className="border-t border-neutral-400 pt-2">
          <p className="font-bold">Direção Escolar</p>
          <p className="text-neutral-500">Escola Municipal Deputado Renato Azeredo</p>
        </div>
      </div>
    </div>
  );
};
