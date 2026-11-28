import React, { useState, useMemo } from "react";
import {
  Calendar,
  Clock,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  Users,
  Search,
  Filter,
  Plus,
  Printer,
  ChevronRight,
  ArrowRight,
  Stethoscope,
  Info,
  CalendarDays,
  ShieldAlert,
  Edit3,
  Trash2,
  X,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { getTodayISO, formatDateBR } from "../utils/dateUtils";
import {
  calcularPrevisaoAusenciasFuturas,
  DiaPrevisaoAusencia,
  ServidorAusenteFuturoResumo,
  PrevisaoRetornoServidor,
} from "../utils/previsaoAusenciasCalculations";
import { ModalPrevisaoAusenciaFutura } from "./ModalPrevisaoAusenciaFutura";
import { ModalDesignarSubstituto } from "./ModalDesignarSubstituto";
import {
  ModalDetalhesMetricaPrevisao,
  TipoMetricaDetalhe,
} from "./ModalDetalhesMetricaPrevisao";

interface PrevisaoAusenciasFuturasProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onSalvarRegistros?: (novosRegistros: Registro[], novosFuncionarios: Funcionario[]) => Promise<boolean>;
  onAtualizarSubstituto?: (registroIds: string[], novoSubstituto: string) => Promise<boolean>;
  onExcluirRegistro?: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
  onNavegarParaDiaEspecifico?: (dataISO: string) => void;
  onSelecionarServidor?: (funcionarioId: string) => void;
}

export const PrevisaoAusenciasFuturas: React.FC<PrevisaoAusenciasFuturasProps> = ({
  state,
  onShowToast,
  onSalvarRegistros,
  onAtualizarSubstituto,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
  onNavegarParaDiaEspecifico,
  onSelecionarServidor,
}) => {
  const hojeISO = getTodayISO();

  // Estados dos filtros
  const [diasHorizonte, setDiasHorizonte] = useState<number>(7);
  const [apenasDiasComAusencia, setApenasDiasComAusencia] = useState<boolean>(true);
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");
  const [filtroSubstituto, setFiltroSubstituto] = useState<"todos" | "pendentes" | "definidos">("todos");
  const [buscaNome, setBuscaNome] = useState<string>("");

  // Modais
  const [modalPrevisaoAberto, setModalPrevisaoAberto] = useState<boolean>(false);
  const [dataSugeridaModal, setDataSugeridaModal] = useState<string | undefined>(undefined);

  const [modalSubstitutoAberto, setModalSubstitutoAberto] = useState<boolean>(false);
  const [substitutoAlvo, setSubstitutoAlvo] = useState<{
    servidorNome: string;
    dataBR: string;
    substitutoAtual?: string | null;
    registroIds: string[];
  } | null>(null);

  // Modal de Detalhamento das Métricas dos Cards
  const [modalDetalheMetrica, setModalDetalheMetrica] = useState<TipoMetricaDetalhe | null>(null);

  // Estado para exclusão de ausência futura
  const [registroParaExcluirPrevisao, setRegistroParaExcluirPrevisao] = useState<{
    registroId: string;
    funcionarioNome: string;
    dataBR: string;
    tipoDescricao: string;
    motivo: string;
  } | null>(null);
  const [isDeletingPrevisao, setIsDeletingPrevisao] = useState<boolean>(false);

  const handleConfirmarExclusaoPrevisao = async () => {
    if (!registroParaExcluirPrevisao) return;
    setIsDeletingPrevisao(true);
    try {
      if (onExcluirRegistro) {
        await onExcluirRegistro(registroParaExcluirPrevisao.registroId);
      }
      onShowToast("sucesso", `Lançamento de ${registroParaExcluirPrevisao.funcionarioNome} apagado com sucesso!`);
      setRegistroParaExcluirPrevisao(null);
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao apagar o lançamento de ausência.");
    } finally {
      setIsDeletingPrevisao(false);
    }
  };

  // Executa o cálculo da previsão
  const previsao = useMemo(() => {
    return calcularPrevisaoAusenciasFuturas(state, diasHorizonte, hojeISO, false);
  }, [state, diasHorizonte, hojeISO]);

  // Filtra os dias e os professores dentro de cada dia
  const diasFiltrados = useMemo(() => {
    return previsao.dias.map((dia) => {
      // Filtra os professores do dia
      const profsFiltrados = dia.professoresAusentes.filter((p) => {
        // Busca textual
        if (buscaNome.trim()) {
          const termo = buscaNome.toLowerCase();
          const matchNome = p.funcionario.nome.toLowerCase().includes(termo);
          const matchCargo = p.funcionario.cargo.toLowerCase().includes(termo);
          const matchSubst = (p.substituto || "").toLowerCase().includes(termo);
          if (!matchNome && !matchCargo && !matchSubst) return false;
        }

        // Filtro por Turno
        if (filtroTurno !== "todos") {
          if (p.turno.toLowerCase() !== filtroTurno.toLowerCase()) return false;
        }

        // Filtro por Substituto
        if (filtroSubstituto === "pendentes") {
          if (p.substituto && p.substituto.trim().length > 0) return false;
        } else if (filtroSubstituto === "definidos") {
          if (!p.substituto || p.substituto.trim().length === 0) return false;
        }

        return true;
      });

      return {
        ...dia,
        professoresAusentes: profsFiltrados,
        totalAusentesFiltrados: profsFiltrados.length,
      };
    }).filter((dia) => {
      if (apenasDiasComAusencia) {
        return dia.totalAusentesFiltrados > 0;
      }
      return true;
    });
  }, [previsao.dias, buscaNome, filtroTurno, filtroSubstituto, apenasDiasComAusencia]);

  // Abre modal de substituto
  const handleAbrirModalSubstituto = (
    servidorNome: string,
    dataBR: string,
    substitutoAtual?: string | null,
    registroId?: string | null
  ) => {
    const ids = registroId ? [registroId] : [];
    setSubstitutoAlvo({
      servidorNome,
      dataBR,
      substitutoAtual,
      registroIds: ids,
    });
    setModalSubstitutoAberto(true);
  };

  // Callback de salvar substituto
  const handleConfirmarSubstituto = async (registroIds: string[], novoSubstituto: string) => {
    if (onAtualizarSubstituto) {
      return await onAtualizarSubstituto(registroIds, novoSubstituto);
    }
    onShowToast("info", `Substituto "${novoSubstituto}" registrado.`);
    return true;
  };

  // Abre modal de agendamento com data específica
  const handleNovoAgendamentoParaDia = (dataISO: string) => {
    setDataSugeridaModal(dataISO);
    setModalPrevisaoAberto(true);
  };

  // Salvar registros do modal de previsão
  const handleSalvarPrevisao = async (novosRegistros: Registro[]) => {
    if (onSalvarRegistros) {
      const sucesso = await onSalvarRegistros(novosRegistros, []);
      if (sucesso) {
        onShowToast("sucesso", `${novosRegistros.length} dia(s) de ausência futura cadastrado(s) com sucesso!`);
        return true;
      }
      return false;
    }
    onShowToast("erro", "Função de salvar não disponível neste contexto.");
    return false;
  };

  return (
    <div id="container-previsao-ausencias-futuras" className="space-y-6 animate-in fade-in">
      {/* Barra de Título & Ações Principais */}
      <div className="bg-white dark:bg-[#1e221b] p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f] flex items-center justify-center shrink-0 mt-0.5">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
                Previsão de Ausências Futuras — Dias Seguintes
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#165131] text-white">
                EMDRA
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Planejamento preventivo de afastamentos médicos, licenças e escala de substituições
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            id="btn-imprimir-previsao-futura"
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700/60 text-xs font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 transition-colors shadow-2xs"
            title="Imprimir quadro de previsão e substituições"
          >
            <Printer className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>Imprimir Quadro</span>
          </button>

          <button
            id="btn-abrir-modal-agendar-previsao"
            type="button"
            onClick={() => {
              setDataSugeridaModal(undefined);
              setModalPrevisaoAberto(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#165131] hover:bg-[#124227] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ Agendar Ausência Futura</span>
          </button>
        </div>
      </div>

      {/* Cards de Métricas e Síntese da Previsão — Clicáveis para Abrir Detalhes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total de Ausências no Período */}
        <button
          id="card-metrica-ausencias-previstas"
          type="button"
          onClick={() => setModalDetalheMetrica("ausencias")}
          className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-amber-400 dark:hover:border-amber-600 shadow-2xs hover:shadow-md transition-all flex items-center justify-between text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          title="Clique para ver a relação detalhada de todas as ausências previstas"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Ausências Previstas ({diasHorizonte} dias)
            </span>
            <div className="text-2xl font-black text-neutral-900 dark:text-neutral-100 mt-0.5">
              {previsao.totalAusenciasOcorrencias}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                dias-homem de ausência
              </span>
            </div>
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 group-hover:underline flex items-center gap-0.5 mt-1">
              Ver detalhes →
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </button>

        {/* Servidores Únicos Afastados */}
        <button
          id="card-metrica-professores-afastados"
          type="button"
          onClick={() => setModalDetalheMetrica("professores")}
          className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-blue-400 dark:hover:border-blue-600 shadow-2xs hover:shadow-md transition-all flex items-center justify-between text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          title="Clique para ver a lista de professores e servidores afastados"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Professores Afastados
            </span>
            <div className="text-2xl font-black text-neutral-900 dark:text-neutral-100 mt-0.5">
              {previsao.totalServidoresDistintos}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                servidores com previsão
              </span>
            </div>
            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 group-hover:underline flex items-center gap-0.5 mt-1">
              Ver detalhes →
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
        </button>

        {/* Substituições Pendentes */}
        <button
          id="card-metrica-substituicoes-pendentes"
          type="button"
          onClick={() => setModalDetalheMetrica("substituicoes")}
          className={`p-4 rounded-2xl border shadow-2xs hover:shadow-md transition-all flex items-center justify-between text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
            previsao.totalSubstituicoesPendentes > 0
              ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 hover:border-amber-400 dark:hover:border-amber-600"
              : "bg-white dark:bg-[#1e221b] border-neutral-200 dark:border-neutral-800 hover:border-emerald-400 dark:hover:border-emerald-600"
          }`}
          title="Clique para ver turmas sem cobertura e designar professores substitutos"
        >
          <div>
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                previsao.totalSubstituicoesPendentes > 0
                  ? "text-amber-800 dark:text-amber-300"
                  : "text-neutral-500 dark:text-neutral-400"
              }`}
            >
              Substituições Pendentes
            </span>
            <div
              className={`text-2xl font-black mt-0.5 ${
                previsao.totalSubstituicoesPendentes > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-neutral-900 dark:text-neutral-100"
              }`}
            >
              {previsao.totalSubstituicoesPendentes}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {previsao.totalSubstituicoesPendentes > 0
                  ? "turmas requerem cobertura"
                  : "todas escaladas"}
              </span>
            </div>
            <span
              className={`text-[10px] font-bold group-hover:underline flex items-center gap-0.5 mt-1 ${
                previsao.totalSubstituicoesPendentes > 0
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {previsao.totalSubstituicoesPendentes > 0 ? "Escalar agora →" : "Ver detalhes →"}
            </span>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 ${
              previsao.totalSubstituicoesPendentes > 0
                ? "bg-amber-500 text-white"
                : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {previsao.totalSubstituicoesPendentes > 0 ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>
        </button>

        {/* Retornos Previstos */}
        <button
          id="card-metrica-proximos-retornos"
          type="button"
          onClick={() => setModalDetalheMetrica("retornos")}
          className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-emerald-400 dark:hover:border-emerald-600 shadow-2xs hover:shadow-md transition-all flex items-center justify-between text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          title="Clique para ver os servidores que retornarão às atividades nos próximos dias"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Próximos Retornos
            </span>
            <div className="text-2xl font-black text-neutral-900 dark:text-neutral-100 mt-0.5">
              {previsao.proximosRetornos.length}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                retornando às atividades
              </span>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline flex items-center gap-0.5 mt-1">
              Ver detalhes →
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Destaque do Dia com Maior Pico de Ausências */}
      {previsao.diaPicoAusencias && previsao.diaPicoAusencias.totalAusentes > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Atenção da Coordenação: Dia com maior número de ausências previstas
              </div>
              <div className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                <span className="font-semibold text-amber-950 dark:text-amber-100">
                  {previsao.diaPicoAusencias.diaSemanaNome}, {previsao.diaPicoAusencias.dataBR}
                </span>{" "}
                ({previsao.diaPicoAusencias.diasNoFuturo === 1 ? "Amanhã" : `em ${previsao.diaPicoAusencias.diasNoFuturo} dias`}) —{" "}
                <span className="font-bold">{previsao.diaPicoAusencias.totalAusentes} professor(es)</span> previsto(s).
                {previsao.diaPicoAusencias.substituicoesPendentes > 0 && (
                  <span className="ml-1 text-rose-700 dark:text-rose-400 font-bold">
                    ({previsao.diaPicoAusencias.substituicoesPendentes} substituição(ões) ainda pendente(s)!)
                  </span>
                )}
              </div>
            </div>
          </div>

          {onNavegarParaDiaEspecifico && (
            <button
              type="button"
              onClick={() => onNavegarParaDiaEspecifico(previsao.diaPicoAusencias!.dataISO)}
              className="text-xs font-bold text-amber-900 dark:text-amber-200 hover:text-amber-950 underline flex items-center gap-1 shrink-0"
            >
              <span>Ver detalhes do dia</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Barra de Filtros e Controles Interativos */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Seletor do Horizonte de Dias */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-neutral-600 dark:text-neutral-400 mr-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Horizonte:
            </span>
            {[
              { dias: 7, label: "Próximos 7 dias (Semana)" },
              { dias: 14, label: "14 dias (Quinzena)" },
              { dias: 21, label: "21 dias (3 Semanas)" },
              { dias: 30, label: "30 dias (Mês)" },
            ].map((op) => (
              <button
                key={op.dias}
                id={`btn-horizonte-${op.dias}`}
                type="button"
                onClick={() => setDiasHorizonte(op.dias)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  diasHorizonte === op.dias
                    ? "bg-[#165131] text-white shadow-xs font-bold"
                    : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70"
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>

          {/* Alternador: Apenas com ausências vs Todos os dias */}
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer select-none">
              <input
                id="checkbox-apenas-com-ausencia"
                type="checkbox"
                checked={apenasDiasComAusencia}
                onChange={(e) => setApenasDiasComAusencia(e.target.checked)}
                className="w-4 h-4 rounded text-[#165131] focus:ring-[#165131] border-neutral-300 dark:border-neutral-700"
              />
              <span className="font-semibold">Exibir apenas dias com ausências</span>
            </label>
          </div>
        </div>

        {/* Linha secundária de filtros: Busca, Turno e Substituto */}
        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex flex-col md:flex-row md:items-center gap-3">
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              id="input-busca-previsao-nome"
              type="text"
              value={buscaNome}
              onChange={(e) => setBuscaNome(e.target.value)}
              placeholder="Filtrar por nome do professor, cargo ou substituto..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-[#165131]"
            />
          </div>

          {/* Filtro por Turno */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
              Turno:
            </span>
            <select
              id="select-filtro-turno-previsao"
              value={filtroTurno}
              onChange={(e) => setFiltroTurno(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-200 font-medium focus:outline-none"
            >
              <option value="todos">Todos os turnos</option>
              <option value="manha">Manhã</option>
              <option value="tarde">Tarde</option>
              <option value="noite">Noite</option>
              <option value="extensao">Extensão</option>
            </select>
          </div>

          {/* Filtro por Cobertura / Substituto */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
              Substituto:
            </span>
            <select
              id="select-filtro-substituto-previsao"
              value={filtroSubstituto}
              onChange={(e) => setFiltroSubstituto(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-200 font-medium focus:outline-none"
            >
              <option value="todos">Todos</option>
              <option value="pendentes">⚠️ Pendentes (sem cobertura)</option>
              <option value="definidos">✓ Cobertos (com substituto)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Lista de Dias Seguintes com Previsão */}
      <div className="space-y-4">
        {diasFiltrados.length === 0 ? (
          <div className="bg-white dark:bg-[#1e221b] p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Nenhuma ausência futura encontrada para os filtros selecionados
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-md mx-auto">
                {apenasDiasComAusencia
                  ? `Não há afastamentos ou faltas previstas nos próximos ${diasHorizonte} dias que correspondam à sua pesquisa.`
                  : "Não há registros correspondentes aos critérios de filtro aplicados."}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setApenasDiasComAusencia(false);
                  setBuscaNome("");
                  setFiltroTurno("todos");
                  setFiltroSubstituto("todos");
                }}
                className="text-xs font-bold text-[#165131] dark:text-[#7ad48f] hover:underline"
              >
                Limpar todos os filtros
              </button>
            </div>
          </div>
        ) : (
          diasFiltrados.map((dia) => {
            const hasAusencias = dia.professoresAusentes.length > 0;

            return (
              <div
                key={dia.dataISO}
                id={`card-previsao-dia-${dia.dataISO}`}
                className={`bg-white dark:bg-[#1e221b] rounded-2xl border transition-shadow overflow-hidden shadow-2xs ${
                  hasAusencias
                    ? "border-[#ccd8bf] dark:border-[#384433]"
                    : "border-neutral-200/80 dark:border-neutral-800"
                }`}
              >
                {/* Header do Dia */}
                <div
                  className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b ${
                    hasAusencias
                      ? "bg-[#f8faf6] dark:bg-[#21261d] border-[#ccd8bf]/70 dark:border-[#384433]"
                      : "bg-neutral-50 dark:bg-neutral-900/50 border-neutral-100 dark:border-neutral-800"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center font-bold shrink-0 ${
                        hasAusencias
                          ? "bg-[#165131] text-white"
                          : "bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-tighter leading-none">
                        {dia.diaSemanaCurto}
                      </span>
                      <span className="text-sm leading-none mt-0.5 font-extrabold">
                        {dia.diaMes.split("/")[0]}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                          {dia.diaSemanaNome}, {dia.dataBR}
                        </span>

                        {dia.ehAmanha && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-500 text-white">
                            Amanhã
                          </span>
                        )}

                        {dia.diasNoFuturo > 1 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                            Em {dia.diasNoFuturo} dias
                          </span>
                        )}

                        {dia.eventoEscolar && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                            🏫 {dia.eventoEscolar.titulo}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {hasAusencias ? (
                          <span>
                            <strong className="text-neutral-900 dark:text-neutral-200 font-bold">
                              {dia.professoresAusentes.length}{" "}
                              {dia.professoresAusentes.length === 1
                                ? "professor ausente previsto"
                                : "professores ausentes previstos"}
                            </strong>
                            {dia.substituicoesPendentes > 0 && (
                              <span className="ml-2 text-amber-700 dark:text-amber-400 font-bold">
                                • {dia.substituicoesPendentes} substituição(ões) pendente(s)
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            ✓ Nenhuma ausência prevista • Equipe completa
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Ações do Dia */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleNovoAgendamentoParaDia(dia.dataISO)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#165131] dark:text-[#7ad48f] hover:bg-[#165131]/10 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agendar neste dia</span>
                    </button>

                    {onNavegarParaDiaEspecifico && (
                      <button
                        type="button"
                        onClick={() => onNavegarParaDiaEspecifico(dia.dataISO)}
                        className="px-2.5 py-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors flex items-center gap-1"
                      >
                        <span>Folha do dia</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Conteúdo com os Professores Ausentes */}
                {hasAusencias ? (
                  <div className="p-4 divide-y divide-neutral-100 dark:divide-neutral-800/80">
                    {dia.professoresAusentes.map((prof) => {
                      const temSubstituto = prof.substituto && prof.substituto.trim().length > 0;

                      return (
                        <div
                          key={prof.funcionario.id + dia.dataISO}
                          className="py-3 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          {/* Dados do Servidor */}
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                              {prof.funcionario.nome
                                .split(" ")
                                .slice(0, 2)
                                .map((n) => n[0])
                                .join("")}
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                  {prof.funcionario.nome}
                                </span>

                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                  {prof.turno}
                                </span>

                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    prof.tipoAusencia === "atestado_medico"
                                      ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                                      : prof.tipoAusencia === "licenca_geser"
                                      ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  }`}
                                >
                                  {prof.tipoDescricao}
                                </span>
                              </div>

                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-2 flex-wrap">
                                <span>{prof.funcionario.cargo}</span>
                                {prof.observacao && (
                                  <>
                                    <span>•</span>
                                    <span className="italic text-neutral-600 dark:text-neutral-300">
                                      {prof.observacao}
                                    </span>
                                  </>
                                )}
                                {prof.dataRetornoPrevista && (
                                  <>
                                    <span>•</span>
                                    <span className="text-[#165131] dark:text-[#7ad48f] font-semibold">
                                      Retorno previsto: {formatDateBR(prof.dataRetornoPrevista)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Cobertura / Substituto */}
                          <div className="flex items-center gap-2 justify-between md:justify-end shrink-0 pl-12 md:pl-0">
                            {temSubstituto ? (
                              <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 px-3 py-1.5 rounded-xl text-xs">
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="text-emerald-900 dark:text-emerald-200">
                                  Substituto: <strong>{prof.substituto}</strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAbrirModalSubstituto(
                                      prof.funcionario.nome,
                                      dia.dataBR,
                                      prof.substituto,
                                      prof.registroId
                                    )
                                  }
                                  className="ml-1 text-[11px] text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 underline font-medium"
                                >
                                  Alterar
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/50 px-2.5 py-1 rounded-lg flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  Substituto Pendente
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAbrirModalSubstituto(
                                      prof.funcionario.nome,
                                      dia.dataBR,
                                      null,
                                      prof.registroId
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-bold text-[#165131] dark:text-[#7ad48f] bg-[#165131]/10 hover:bg-[#165131]/20 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Designar</span>
                                </button>
                              </div>
                            )}

                            {onSelecionarServidor && (
                              <button
                                type="button"
                                onClick={() => onSelecionarServidor(prof.funcionario.id)}
                                className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded"
                                title="Ver ficha do servidor"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            )}

                            {onExcluirRegistro && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRegistroParaExcluirPrevisao({
                                    registroId: prof.registroId,
                                    funcionarioNome: prof.funcionario.nome,
                                    dataBR: dia.dataBR,
                                    tipoDescricao: prof.tipoDescricao,
                                    motivo: prof.motivo,
                                  })
                                }
                                className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Apagar este registro de falta/atestado"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-4 px-5 text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Nenhuma ausência cadastrada. Equipe docente 100% presente prevista.</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Seção Informativa: Cronograma de Próximos Retornos de Afastamento */}
      {previsao.proximosRetornos.length > 0 && (
        <div className="bg-white dark:bg-[#1e221b] p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-3">
          <div className="flex items-center gap-2.5 pb-2 border-b border-neutral-100 dark:border-neutral-800">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                Cronograma de Retornos Previstos à Escola
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Professores que estão concluindo atestados e retornando às atividades letivas
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {previsao.proximosRetornos.map((ret) => (
              <div
                key={ret.funcionario.id + ret.dataRetornoPrevistaISO}
                className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/40 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {ret.funcionario.nome}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {ret.diasParaRetorno === 0
                      ? "Retorna Hoje"
                      : ret.diasParaRetorno === 1
                      ? "Retorna Amanhã"
                      : `Retorno em ${ret.diasParaRetorno} dias`}
                  </span>
                </div>

                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Data prevista de volta:{" "}
                  <strong className="text-neutral-800 dark:text-neutral-200">
                    {ret.dataRetornoPrevistaBR}
                  </strong>
                </div>

                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                  Motivo: {ret.tipoAusencia} ({ret.diasAfastamentoTotal} dias de afastamento)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modais Integrados */}
      <ModalPrevisaoAusenciaFutura
        isOpen={modalPrevisaoAberto}
        onClose={() => setModalPrevisaoAberto(false)}
        funcionariosAtivos={state.funcionarios.filter((f) => f.ativo)}
        dataInicialSugerida={dataSugeridaModal}
        onSalvar={handleSalvarPrevisao}
      />

      {substitutoAlvo && (
        <ModalDesignarSubstituto
          isOpen={modalSubstitutoAberto}
          onClose={() => {
            setModalSubstitutoAberto(false);
            setSubstitutoAlvo(null);
          }}
          servidorAusenteNome={substitutoAlvo.servidorNome}
          dataAusenciaBR={substitutoAlvo.dataBR}
          substitutoAtual={substitutoAlvo.substitutoAtual}
          registroIds={substitutoAlvo.registroIds}
          funcionariosAtivos={state.funcionarios.filter((f) => f.ativo)}
          onConfirmar={handleConfirmarSubstituto}
        />
      )}

      {/* Modal de Detalhamento da Métrica Clicada */}
      {modalDetalheMetrica && (
        <ModalDetalhesMetricaPrevisao
          tipo={modalDetalheMetrica}
          onClose={() => setModalDetalheMetrica(null)}
          previsao={previsao}
          state={state}
          onNavegarParaDiaEspecifico={onNavegarParaDiaEspecifico}
          onSelecionarServidor={onSelecionarServidor}
          onAtualizarSubstituto={onAtualizarSubstituto}
          onAbrirModalSubstituto={handleAbrirModalSubstituto}
          onShowToast={onShowToast}
        />
      )}

      {/* Modal de Confirmação para Cancelar/Apagar Ausência Prevista */}
      {registroParaExcluirPrevisao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95 space-y-4">
            <button
              onClick={() => setRegistroParaExcluirPrevisao(null)}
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
                  Cancelar Ausência Prevista
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 mt-0.5">
                  Deseja realmente apagar o lançamento de <strong>{registroParaExcluirPrevisao.funcionarioNome}</strong>?
                </p>
              </div>
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-[#252b21] rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs space-y-1.5">
              <p>
                <strong>Data:</strong> {registroParaExcluirPrevisao.dataBR}
              </p>
              <p>
                <strong>Tipo:</strong> {registroParaExcluirPrevisao.tipoDescricao}
              </p>
              <p>
                <strong>Motivo:</strong> {registroParaExcluirPrevisao.motivo || "Sem observação"}
              </p>
              <p className="text-[11px] text-neutral-500">
                💡 O registro será removido da previsão e o saldo do servidor será atualizado.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setRegistroParaExcluirPrevisao(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={isDeletingPrevisao}
                onClick={handleConfirmarExclusaoPrevisao}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingPrevisao ? "Cancelando..." : "Sim, Apagar Ausência"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
