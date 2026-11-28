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
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { addDaysUTC, formatDateBR, getTodayISO } from "../utils/dateUtils";
import {
  calcularAusentesDoDia,
  ProfessorAusenteDia,
  ProfessorAtrasadoDia,
} from "../utils/ausenciasDoDiaCalculations";
import { PrevisaoAusenciasFuturas } from "./PrevisaoAusenciasFuturas";
import { calcularPrevisaoAusenciasFuturas } from "../utils/previsaoAusenciasCalculations";

interface PainelAusentesHojeProps {
  state: AppState;
  onNavegarParaRegistro?: (dataInicial?: string) => void;
  onSelecionarServidor?: (funcionarioId: string) => void;
  onAbrirVisaoCompleta?: () => void;
  onAbrirPrevisaoFutura?: () => void;
  onShowToast?: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onSalvarRegistros?: (novosRegistros: Registro[], novosFuncionarios: Funcionario[]) => Promise<boolean>;
  onAtualizarSubstituto?: (registroIds: string[], novoSubstituto: string) => Promise<boolean>;
  onExcluirRegistro?: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
  modoCompacto?: boolean;
  abaPadrao?: "dia" | "previsao";
}

export const PainelAusentesHoje: React.FC<PainelAusentesHojeProps> = ({
  state,
  onNavegarParaRegistro,
  onSelecionarServidor,
  onAbrirVisaoCompleta,
  onAbrirPrevisaoFutura,
  onShowToast,
  onSalvarRegistros,
  onAtualizarSubstituto,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
  modoCompacto = false,
  abaPadrao = "dia",
}) => {
  const hojeISO = getTodayISO();
  const [abaAtiva, setAbaAtiva] = useState<"dia" | "previsao">(abaPadrao);
  const [dataSelecionada, setDataSelecionada] = useState<string>(hojeISO);
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");

  // Estado para exclusão de falta/atestado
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

  // Previsão rápida dos próximos 7 dias para badges e alertas
  const previsao7dias = useMemo(
    () => calcularPrevisaoAusenciasFuturas(state, 7, hojeISO, false),
    [state, hojeISO]
  );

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

  // Funções de Exclusão de Falta/Atestado/Atraso
  const handleAbrirExclusaoAusencia = (prof: ProfessorAusenteDia) => {
    const regAlvo = state.registros.find((r) => r.id === prof.registroId);
    let registrosRelacionadosIds: string[] = [prof.registroId];

    if (regAlvo) {
      // Localiza outros registros do mesmo afastamento (mesmo funcionário e criadoEm próximo ou bloco)
      const outros = state.registros.filter((r) => {
        if (r.id === regAlvo.id || r.excluidoEm) return false;
        if (r.funcionarioId !== regAlvo.funcionarioId) return false;
        if (
          regAlvo.criadoEm &&
          r.criadoEm &&
          Math.abs(new Date(r.criadoEm).getTime() - new Date(regAlvo.criadoEm).getTime()) < 60000
        ) {
          return true;
        }
        return false;
      });
      if (outros.length > 0) {
        registrosRelacionadosIds = [regAlvo.id, ...outros.map((o) => o.id)];
      }
    }

    setRegistroParaExcluir({
      registroId: prof.registroId,
      funcionarioNome: prof.funcionario.nome,
      funcionarioId: prof.funcionario.id,
      dataBR: formatDateBR(dataSelecionada),
      dataISO: dataSelecionada,
      tipoDescricao: prof.tipoDescricao,
      motivo: prof.motivo,
      registrosRelacionadosIds,
      ehMultiDias: registrosRelacionadosIds.length > 1,
    });
    setApagarTodosDiasAtestado(registrosRelacionadosIds.length > 1);
  };

  const handleConfirmarExclusao = async () => {
    if (!registroParaExcluir) return;
    setIsDeleting(true);
    try {
      if (registroParaExcluir.ehMultiDias && apagarTodosDiasAtestado && onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote(registroParaExcluir.registrosRelacionadosIds);
      } else if (onExcluirRegistro) {
        await onExcluirRegistro(registroParaExcluir.registroId);
      }
      if (onShowToast) {
        onShowToast("sucesso", `Lançamento de ${registroParaExcluir.tipoDescricao} apagado com sucesso!`);
      }
      setRegistroParaExcluir(null);
    } catch (err) {
      console.error(err);
      if (onShowToast) {
        onShowToast("erro", "Erro ao apagar o lançamento.");
      }
    } finally {
      setIsDeleting(false);
    }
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

        {/* Banner de Previsão Futura dos Próximos Dias no Widget */}
        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-2 flex-wrap text-xs">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#165131] dark:text-[#7ad48f] shrink-0" />
            <span className="text-neutral-700 dark:text-neutral-300">
              Previsão (próximos 7 dias):{" "}
              <strong className="text-neutral-900 dark:text-neutral-100 font-bold">
                {previsao7dias.totalAusenciasOcorrencias}{" "}
                {previsao7dias.totalAusenciasOcorrencias === 1
                  ? "ausência prevista"
                  : "ausências previstas"}
              </strong>
              {previsao7dias.totalSubstituicoesPendentes > 0 && (
                <span className="ml-1 text-amber-700 dark:text-amber-400 font-bold">
                  ({previsao7dias.totalSubstituicoesPendentes} requerem substituto)
                </span>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onAbrirPrevisaoFutura) {
                onAbrirPrevisaoFutura();
              } else if (onAbrirVisaoCompleta) {
                setAbaAtiva("previsao");
                onAbrirVisaoCompleta();
              }
            }}
            className="text-xs font-bold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center gap-1 cursor-pointer ml-auto"
          >
            <span>Ver Previsão Futura →</span>
          </button>
        </div>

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
  // MODO COMPLETO (VISÃO DEDICADA "AUSÊNCIAS DE HOJE & PREVISÃO")
  // -------------------------------------------------------------
  return (
    <div id="painel-ausencias-hoje-completo" className="space-y-4">
      {/* Seletor de Visão do Módulo: Hoje/Dia Específico vs Previsão Futura */}
      <div className="flex items-center gap-2 p-1.5 bg-neutral-100 dark:bg-[#252b21] rounded-2xl border border-neutral-200/80 dark:border-neutral-800 no-print">
        <button
          id="btn-subtab-ausencias-dia"
          type="button"
          onClick={() => setAbaAtiva("dia")}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            abaAtiva === "dia"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/50"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Ausências do Dia (Hoje / Específico)</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              abaAtiva === "dia"
                ? "bg-white/20 text-white"
                : "bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
            }`}
          >
            {resumo.totalAusentes}
          </span>
        </button>

        <button
          id="btn-subtab-previsao-futura"
          type="button"
          onClick={() => setAbaAtiva("previsao")}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            abaAtiva === "previsao"
              ? "bg-[#165131] text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/50"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Previsão de Ausências Futuras (Dias Seguintes)</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              abaAtiva === "previsao"
                ? "bg-white/20 text-white"
                : previsao7dias.totalAusenciasOcorrencias > 0
                ? "bg-amber-500 text-white shadow-xs"
                : "bg-emerald-600 text-white"
            }`}
          >
            {previsao7dias.totalAusenciasOcorrencias} previstas
          </span>
        </button>
      </div>

      {abaAtiva === "previsao" ? (
        <PrevisaoAusenciasFuturas
          state={state}
          onShowToast={onShowToast}
          onSalvarRegistros={onSalvarRegistros}
          onAtualizarSubstituto={onAtualizarSubstituto}
          onExcluirRegistro={onExcluirRegistro}
          onExcluirRegistrosEmLote={onExcluirRegistrosEmLote}
          onNavegarParaDiaEspecifico={(dataISO) => {
            setDataSelecionada(dataISO);
            setAbaAtiva("dia");
          }}
          onSelecionarServidor={onSelecionarServidor}
        />
      ) : (
        <>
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

      {/* Cartões de Métricas do Dia — Clicáveis para Filtrar e Ver Detalhes */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Total Geral de Ausentes */}
        <button
          id="btn-card-filtro-total-ausentes"
          type="button"
          onClick={() => setFiltroTipo("todos")}
          className={`p-3.5 rounded-2xl border shadow-2xs text-left cursor-pointer transition-all hover:shadow-md group focus:outline-none ${
            filtroTipo === "todos" ? "ring-2 ring-[#165131]" : ""
          } ${
            resumo.totalAusentes > 0
              ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/40 text-amber-900 dark:text-amber-200"
              : "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-200"
          }`}
          title="Clique para ver todos os ausentes do dia"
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
          <span className="text-[10px] block mt-1 opacity-70 group-hover:underline">
            {resumo.totalAusentes === 0
              ? "Quadro 100% presente"
              : "Clique para listar todos →"}
          </span>
        </button>

        {/* Atestados Médicos / Licenças */}
        <button
          id="btn-card-filtro-atestados"
          type="button"
          onClick={() => setFiltroTipo(filtroTipo === "atestados" ? "todos" : "atestados")}
          className={`p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border shadow-2xs text-left cursor-pointer transition-all hover:shadow-md group focus:outline-none ${
            filtroTipo === "atestados"
              ? "border-emerald-600 ring-2 ring-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/30"
              : "border-[#c4e4c4] dark:border-[#2b4f31]"
          }`}
          title="Clique para filtrar apenas atestados médicos e licenças"
        >
          <span className="text-[10px] uppercase font-bold tracking-wider text-[#2e7d32] dark:text-[#7ad48f] block">
            Atestados & Licenças
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-[#2e7d32] dark:text-[#7ad48f]">
              {resumo.totalAtestados}
            </span>
            <span className="text-xs font-semibold text-neutral-400">abonados</span>
          </div>
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block mt-1 group-hover:underline">
            {filtroTipo === "atestados" ? "✓ Filtrando atestados" : "Ver atestados →"}
          </span>
        </button>

        {/* Faltas Não Abonadas (Com débito) */}
        <button
          id="btn-card-filtro-faltas"
          type="button"
          onClick={() => setFiltroTipo(filtroTipo === "faltas" ? "todos" : "faltas")}
          className={`p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border shadow-2xs text-left cursor-pointer transition-all hover:shadow-md group focus:outline-none ${
            filtroTipo === "faltas"
              ? "border-rose-600 ring-2 ring-rose-500 bg-rose-50/30 dark:bg-rose-950/30"
              : "border-[#ecc5b6] dark:border-[#5a2e21]"
          }`}
          title="Clique para filtrar apenas faltas com débito"
        >
          <span className="text-[10px] uppercase font-bold tracking-wider text-[#b84a28] dark:text-[#f0896e] block">
            Faltas Não Abonadas
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
              {resumo.totalFaltasDebito}
            </span>
            <span className="text-xs font-semibold text-neutral-400">com débito</span>
          </div>
          <span className="text-[10px] text-[#b84a28] dark:text-[#f0896e] block mt-1 group-hover:underline">
            {filtroTipo === "faltas" ? "✓ Filtrando faltas" : "Ver faltas →"}
          </span>
        </button>

        {/* Atrasos / Saídas */}
        <button
          id="btn-card-filtro-atrasos"
          type="button"
          onClick={() => {
            const el = document.getElementById("secao-atrasos-hoje");
            if (el) {
              el.scrollIntoView({ behavior: "smooth" });
            }
          }}
          className="p-3.5 rounded-2xl bg-white dark:bg-[#1e221b] border border-neutral-200/80 dark:border-neutral-800 shadow-2xs text-left cursor-pointer transition-all hover:shadow-md group focus:outline-none hover:border-neutral-400"
          title="Clique para rolar até a relação de atrasos do dia"
        >
          <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 dark:text-neutral-400 block">
            Atrasos no Dia
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-neutral-800 dark:text-neutral-100">
              {resumo.totalAtrasos}
            </span>
            <span className="text-xs font-semibold text-neutral-400">ocorrências</span>
          </div>
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block mt-1 group-hover:underline">
            Ver relação de atrasos →
          </span>
        </button>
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

                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
                    {onSelecionarServidor && (
                      <button
                        type="button"
                        onClick={() => onSelecionarServidor(prof.funcionario.id)}
                        className="text-xs font-semibold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center gap-1 cursor-pointer no-print"
                      >
                        <span>Ficha / Saldo</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}

                    {onExcluirRegistro && (
                      <button
                        type="button"
                        onClick={() => handleAbrirExclusaoAusencia(prof)}
                        className="py-1 px-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl border border-rose-200 dark:border-rose-900/50 flex items-center gap-1.5 transition-colors cursor-pointer no-print shadow-2xs"
                        title="Apagar este lançamento de falta ou atestado"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Apagar Falta / Atestado</span>
                      </button>
                    )}
                  </div>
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

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-xs text-orange-700 dark:text-orange-400 bg-orange-100 dark:bg-orange-950 px-2 py-0.5 rounded-lg border border-orange-200 dark:border-orange-800">
                    +{atraso.minutosAtraso} min
                  </span>

                  {onExcluirRegistro && (
                    <button
                      type="button"
                      onClick={() => {
                        setRegistroParaExcluir({
                          registroId: atraso.registroId,
                          funcionarioNome: atraso.funcionario.nome,
                          funcionarioId: atraso.funcionario.id,
                          dataBR: formatDateBR(dataSelecionada),
                          dataISO: dataSelecionada,
                          tipoDescricao: "Atraso no Horário",
                          motivo: `${atraso.motivo} (${atraso.minutosAtraso} min)`,
                          registrosRelacionadosIds: [atraso.registroId],
                          ehMultiDias: false,
                        });
                        setApagarTodosDiasAtestado(false);
                      }}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Apagar este registro de atraso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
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

      {/* Modal de Confirmação para Apagar Falta / Atestado / Atraso */}
      {registroParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95 space-y-4">
            <button
              onClick={() => setRegistroParaExcluir(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl cursor-pointer"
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
                      name="escopoExclusao"
                      checked={apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(true)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar todo o período deste atestado ({registroParaExcluir.registrosRelacionadosIds.length} dias)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusao"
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
        </>
      )}
    </div>
  );
};
