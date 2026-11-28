import React, { useState, useMemo } from "react";
import {
  Calendar,
  CalendarCheck,
  CalendarDays,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  Search,
  Filter,
  Plus,
  Printer,
  FileText,
  ChevronDown,
  ChevronUp,
  Award,
  Sparkles,
  PartyPopper,
  GraduationCap,
  MapPin,
  RefreshCw,
  Edit2,
  Trash2,
  X,
  Check,
  Download,
  Building2,
  Info,
} from "lucide-react";
import {
  AppState,
  CategoriaEvento,
  EventoEscolar,
  Funcionario,
  ParticipacaoEvento,
  StatusEvento,
  StatusParticipacao,
} from "../types";
import { formatDateBR, getTodayISO } from "../utils/dateUtils";
import {
  calcularEstatisticasSabadosEventos,
  formatCategoriaEvento,
  getBadgeCategoriaEvento,
  getBadgeStatusEvento,
  getBadgeStatusParticipacao,
  sincronizarEventoComBancoDeHoras,
} from "../utils/sabadosCalculations";

interface TabelaSabadosEventosProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onSalvarEvento?: (evento: EventoEscolar) => Promise<boolean>;
  onExcluirEvento?: (eventoId: string) => Promise<boolean>;
  onSincronizarBancoHoras?: (evento: EventoEscolar) => Promise<boolean>;
}

export const TabelaSabadosEventos: React.FC<TabelaSabadosEventosProps> = ({
  state,
  onShowToast,
  onSalvarEvento,
  onExcluirEvento,
  onSincronizarBancoHoras,
}) => {
  const [anoFiltro] = useState<number>(2026);
  const [filtroCategoria, setFiltroCategoria] = useState<string>("todas");
  const [filtroStatus, setFiltroStatus] = useState<string>("todos");
  const [filtroBimestre, setFiltroBimestre] = useState<string>("todos");
  const [busca, setBusca] = useState<string>("");
  const [modoVisao, setModoVisao] = useState<"eventos" | "servidores">("eventos");
  const [eventoExpandidoId, setEventoExpandidoId] = useState<string | null>("evento-2026-09-19");

  // Modais
  const [modalEventoAberto, setModalEventoAberto] = useState<boolean>(false);
  const [eventoEmEdicao, setEventoEmEdicao] = useState<EventoEscolar | null>(null);

  const [modalChamadaAberto, setModalChamadaAberto] = useState<boolean>(false);
  const [eventoParaChamada, setEventoParaChamada] = useState<EventoEscolar | null>(null);
  const [filtroNomeChamada, setFiltroNomeChamada] = useState<string>("");

  const [modalAtaAberto, setModalAtaAberto] = useState<boolean>(false);
  const [eventoParaAta, setEventoParaAta] = useState<EventoEscolar | null>(null);

  const hoje = getTodayISO();
  const eventos = state.eventosEscolares || [];
  const funcionariosAtivos = useMemo(() => state.funcionarios.filter((f) => f.ativo), [state.funcionarios]);

  // Estatísticas consolidadas
  const stats = useMemo(
    () => calcularEstatisticasSabadosEventos(eventos, state.funcionarios, anoFiltro),
    [eventos, state.funcionarios, anoFiltro]
  );

  // Filtros aplicados sobre os eventos
  const eventosFiltrados = useMemo(() => {
    return eventos.filter((ev) => {
      if (!ev.data.startsWith(`${anoFiltro}-`)) return false;

      if (filtroCategoria !== "todas" && ev.tipo !== filtroCategoria) return false;
      if (filtroStatus !== "todos" && ev.status !== filtroStatus) return false;

      if (filtroBimestre !== "todos") {
        const mes = parseInt(ev.data.substring(5, 7), 10);
        if (filtroBimestre === "1" && (mes < 2 || mes > 4)) return false; // Fev-Abr
        if (filtroBimestre === "2" && (mes < 5 || mes > 7)) return false; // Mai-Jul
        if (filtroBimestre === "3" && (mes < 8 || mes > 9)) return false; // Ago-Set
        if (filtroBimestre === "4" && (mes < 10 || mes > 12)) return false; // Out-Dez
      }

      if (busca.trim()) {
        const term = busca.toLowerCase();
        const noTitulo = ev.titulo.toLowerCase().includes(term);
        const noLocal = (ev.local || "").toLowerCase().includes(term);
        const naObs = (ev.observacoes || "").toLowerCase().includes(term);
        const naRef = (ev.diaSemanaReferencia || "").toLowerCase().includes(term);
        const noData = formatDateBR(ev.data).includes(term) || ev.data.includes(term);
        if (!noTitulo && !noLocal && !naObs && !naRef && !noData) return false;
      }

      return true;
    });
  }, [eventos, anoFiltro, filtroCategoria, filtroStatus, filtroBimestre, busca]);

  // Handler para salvar/editar evento
  const handleSalvarEventoForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const id = eventoEmEdicao?.id || `evento-${Date.now()}`;
    const titulo = (formData.get("titulo") as string).trim();
    const data = formData.get("data") as string;
    const tipo = formData.get("tipo") as CategoriaEvento;
    const diaSemanaReferencia = (formData.get("diaSemanaReferencia") as string).trim();
    const cargaHorariaMin = parseInt(formData.get("cargaHorariaMin") as string, 10) || 240;
    const horarioInicio = (formData.get("horarioInicio") as string).trim() || "07:30";
    const horarioFim = (formData.get("horarioFim") as string).trim() || "11:30";
    const publicoAlvo = (formData.get("publicoAlvo") as string).trim() || "Toda a Comunidade Escolar";
    const local = (formData.get("local") as string).trim() || "Escola Municipal Deputado Renato Azeredo";
    const status = (formData.get("status") as StatusEvento) || "previsto";
    const observacoes = (formData.get("observacoes") as string).trim();

    // Mantém ou inicializa participantes
    let participantes: ParticipacaoEvento[] = eventoEmEdicao?.participantes || [];
    if (participantes.length === 0) {
      participantes = funcionariosAtivos.map((f) => ({
        funcionarioId: f.id,
        status: "presente",
        minutosComputados: cargaHorariaMin,
        observacao: "Convocado para o evento",
      }));
    } else {
      // Atualiza minutos computados se mudou a carga horária
      participantes = participantes.map((p) => ({
        ...p,
        minutosComputados: p.status === "presente" ? cargaHorariaMin : 0,
      }));
    }

    const eventoAtualizado: EventoEscolar = {
      id,
      titulo,
      data,
      tipo,
      diaSemanaReferencia,
      cargaHorariaMin,
      horarioInicio,
      horarioFim,
      publicoAlvo,
      local,
      status,
      observacoes,
      participantes,
      criadoEm: eventoEmEdicao?.criadoEm || new Date().toISOString(),
    };

    if (onSalvarEvento) {
      const ok = await onSalvarEvento(eventoAtualizado);
      if (ok) {
        onShowToast("sucesso", `Sábado/Evento "${titulo}" salvo com sucesso!`);
        setModalEventoAberto(false);
        setEventoEmEdicao(null);
      } else {
        onShowToast("erro", "Falha ao salvar evento.");
      }
    }
  };

  // Handler para atualizar status de um servidor na chamada
  const handleAlterarStatusServidor = (funcId: string, novoStatus: StatusParticipacao) => {
    if (!eventoParaChamada) return;

    const participantesAtualizados = eventoParaChamada.participantes.map((p) => {
      if (p.funcionarioId === funcId) {
        return {
          ...p,
          status: novoStatus,
          minutosComputados: novoStatus === "presente" ? eventoParaChamada.cargaHorariaMin : 0,
        };
      }
      return p;
    });

    // Se o funcionário ainda não estava na lista, adiciona
    if (!participantesAtualizados.some((p) => p.funcionarioId === funcId)) {
      participantesAtualizados.push({
        funcionarioId: funcId,
        status: novoStatus,
        minutosComputados: novoStatus === "presente" ? eventoParaChamada.cargaHorariaMin : 0,
      });
    }

    setEventoParaChamada({
      ...eventoParaChamada,
      participantes: participantesAtualizados,
    });
  };

  // Marcar todos como presentes
  const handleMarcarTodosPresentes = () => {
    if (!eventoParaChamada) return;
    const atualizados = funcionariosAtivos.map((f) => ({
      funcionarioId: f.id,
      status: "presente" as StatusParticipacao,
      minutosComputados: eventoParaChamada.cargaHorariaMin,
      observacao: "Presença confirmada",
    }));
    setEventoParaChamada({
      ...eventoParaChamada,
      participantes: atualizados,
    });
    onShowToast("info", "Todos os servidores marcados como presentes.");
  };

  // Salvar chamada
  const handleSalvarChamada = async () => {
    if (!eventoParaChamada || !onSalvarEvento) return;
    const ok = await onSalvarEvento(eventoParaChamada);
    if (ok) {
      onShowToast("sucesso", `Frequência de "${eventoParaChamada.titulo}" atualizada!`);
      setModalChamadaAberto(false);
      setEventoParaChamada(null);
    } else {
      onShowToast("erro", "Não foi possível atualizar a frequência.");
    }
  };

  // Sincronizar com Banco de Horas
  const handleSincronizarHoras = async (evento: EventoEscolar) => {
    if (!onSincronizarBancoHoras) return;
    const confirmou = window.confirm(
      `Deseja sincronizar o evento "${evento.titulo}" com o Banco de Horas da escola?\n\n` +
        `Isso criará créditos de ${evento.cargaHorariaMin / 60}h para os servidores presentes e débitos para faltas injustificadas no registro oficial.`
    );
    if (!confirmou) return;

    const ok = await onSincronizarBancoHoras(evento);
    if (ok) {
      onShowToast("sucesso", `Horas do evento "${evento.titulo}" integradas ao Banco de Horas!`);
    } else {
      onShowToast("erro", "Falha ao integrar com o Banco de Horas.");
    }
  };

  // Excluir evento
  const handleExcluirEventoClick = async (evento: EventoEscolar) => {
    if (!onExcluirEvento) return;
    if (confirm(`Deseja realmente remover o evento "${evento.titulo}" do calendário?`)) {
      const ok = await onExcluirEvento(evento.id);
      if (ok) {
        onShowToast("sucesso", "Evento removido com sucesso.");
      }
    }
  };

  return (
    <div id="tabela-sabados-eventos-container" className="space-y-6">
      {/* Top Banner Oficial EMDRA */}
      <div
        id="banner-sabados-eventos"
        className="bg-gradient-to-br from-[#1b5835] via-[#14472b] to-[#0c311c] text-white p-5 sm:p-6 rounded-3xl shadow-sm border border-[#2a7a4c]/40 relative overflow-hidden"
      >
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none flex items-center justify-end pr-6">
          <CalendarDays className="w-64 h-64 text-white" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-emerald-200 border border-white/10">
              <Sparkles className="w-3.5 h-3.5" />
              <span>EMDRA • Gestão Pedagógica & Carga Horária 2026</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
              Controle de Sábados Letivos & Eventos Escolares
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
              Acompanhamento oficial de reposições letivas, eventos comunitários, mostras culturais e conselhos de
              classe da <strong>Escola Municipal Deputado Renato Azeredo</strong>. Registro nominal de frequência, carga
              horária cumprida e integração com o Banco de Horas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
            <button
              id="btn-novo-sabado-evento"
              onClick={() => {
                setEventoEmEdicao(null);
                setModalEventoAberto(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14472b] font-bold text-xs sm:text-sm hover:bg-emerald-50 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Sábado / Evento</span>
            </button>

            <button
              id="btn-imprimir-calendario-geral"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm border border-white/20 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir Quadro</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cards de Métricas & Indicadores Executivos Interativos (KPIs com clique para alternar visão ou filtrar) */}
      <div id="cards-kpi-sabados" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total de Eventos 2026 */}
        <button
          id="btn-kpi-sabados-total-eventos"
          type="button"
          onClick={() => {
            setModoVisao("eventos");
            setFiltroStatus("todos");
          }}
          className={`p-4 rounded-2xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-[#165131]/40 ${
            modoVisao === "eventos" && filtroStatus === "todos"
              ? "bg-white dark:bg-[#1e221b] border-[#165131] dark:border-[#7ad48f] shadow-xs"
              : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#384433] hover:border-[#165131]/60 hover:shadow-xs"
          }`}
          title="Clique para ver o calendário e lista completa de eventos"
        >
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Eventos no Calendário</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
              {stats.totalEventos}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">programados</span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-1.5 flex-wrap">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {stats.totalRealizados} realizados • {stats.totalPrevistos} previstos
            </span>
            <span className="text-[10px] font-bold text-[#165131] dark:text-[#7ad48f] group-hover:underline">
              Ver todos →
            </span>
          </div>
        </button>

        {/* Card 2: Carga Horária Cumprida */}
        <button
          id="btn-kpi-sabados-carga-cumprida"
          type="button"
          onClick={() => {
            setModoVisao("eventos");
            setFiltroStatus("realizado");
          }}
          className={`p-4 rounded-2xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
            modoVisao === "eventos" && filtroStatus === "realizado"
              ? "bg-blue-50/50 dark:bg-blue-950/20 border-blue-600 dark:border-blue-400 shadow-xs"
              : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#384433] hover:border-blue-500 hover:shadow-xs"
          }`}
          title="Clique para filtrar apenas os sábados e eventos já realizados com carga cumprida"
        >
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Carga Horária Cumprida</span>
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-blue-700 dark:text-blue-400">
              {Math.round(stats.cargaHorariaCumpridaMin / 60)}h
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              de {Math.round(stats.cargaHorariaTotalPlanejadaMin / 60)}h planejadas
            </span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between">
            <span>{stats.totalSabadosLetivos} sábados de reposição LDB</span>
            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 group-hover:underline">
              Realizados →
            </span>
          </div>
        </button>

        {/* Card 3: Taxa de Assiduidade da Equipe */}
        <button
          id="btn-kpi-sabados-assiduidade-equipe"
          type="button"
          onClick={() => {
            setModoVisao("servidores");
          }}
          className={`p-4 rounded-2xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-purple-500/40 ${
            modoVisao === "servidores"
              ? "bg-purple-50/50 dark:bg-purple-950/20 border-purple-600 dark:border-purple-400 shadow-xs"
              : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#384433] hover:border-purple-500 hover:shadow-xs"
          }`}
          title="Clique para abrir o Quadro de Frequência individual por Servidor"
        >
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Assiduidade da Equipe</span>
            <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-purple-700 dark:text-purple-400">
              {stats.taxaPresencaMediaGeral}%
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">presença média</span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between">
            <span>{funcionariosAtivos.length} servidores docentes</span>
            <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 group-hover:underline">
              Quadro por Servidor →
            </span>
          </div>
        </button>

        {/* Card 4: Próximo Evento / Sábado */}
        <button
          id="btn-kpi-sabados-proximo-evento"
          type="button"
          onClick={() => {
            if (stats.proximoEvento) {
              setModoVisao("eventos");
              setEventoExpandidoId(stats.proximoEvento.id);
            }
          }}
          className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-[#1b2b20] dark:to-[#172e21] p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 shadow-2xs hover:border-emerald-400 dark:hover:border-emerald-600 text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          title="Clique para destacar os detalhes do próximo evento no calendário"
        >
          <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Próximo Evento</span>
            <PartyPopper className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          {stats.proximoEvento ? (
            <div>
              <div className="font-bold text-sm text-neutral-900 dark:text-white line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                {stats.proximoEvento.titulo}
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                <Calendar className="w-3.5 h-3.5" />
                <span>{formatDateBR(stats.proximoEvento.data)}</span>
                {stats.diasAteProximoEvento !== null && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                    {stats.diasAteProximoEvento === 0
                      ? "É HOJE!"
                      : stats.diasAteProximoEvento === 1
                      ? "Amanhã"
                      : `Em ${stats.diasAteProximoEvento} dias`}
                  </span>
                )}
              </div>
              <div className="mt-2 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline">
                Ver detalhes do evento →
              </div>
            </div>
          ) : (
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Nenhum evento futuro agendado para este ano letivo.
            </div>
          )}
        </button>
      </div>

      {/* Seletor de Modo de Visualização: Por Eventos vs Por Servidor */}
      <div
        id="seletor-modo-visao-sabados"
        className="flex items-center justify-between flex-wrap gap-3 bg-white dark:bg-[#1e221b] p-3 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs"
      >
        <div className="flex items-center gap-2">
          <button
            id="btn-modo-eventos"
            onClick={() => setModoVisao("eventos")}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              modoVisao === "eventos"
                ? "bg-[#165131] text-white shadow-xs"
                : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#252b21]"
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Calendário & Tabela de Eventos ({eventosFiltrados.length})</span>
          </button>

          <button
            id="btn-modo-servidores"
            onClick={() => setModoVisao("servidores")}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              modoVisao === "servidores"
                ? "bg-[#165131] text-white shadow-xs"
                : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#252b21]"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Quadro de Frequência por Servidor ({stats.resumoPorServidor.length})</span>
          </button>
        </div>

        {/* Busca rápida */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder={modoVisao === "eventos" ? "Buscar sábado ou evento..." : "Buscar servidor..."}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#384433] text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#165131]"
          />
        </div>
      </div>

      {modoVisao === "eventos" ? (
        <>
          {/* Barra de Filtros de Eventos */}
          <div
            id="filtros-eventos-bar"
            className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-[#1e221b] p-3 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700 dark:text-neutral-300 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filtrar:</span>
            </div>

            {/* Categoria */}
            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
              className="py-1 px-2.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#384433] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              <option value="todas">Todas as Categorias</option>
              <option value="sabado_letivo">Sábados Letivos (Reposição)</option>
              <option value="evento_cultural">Eventos Culturais / Comunitários</option>
              <option value="reuniao_pais_conselho">Reuniões / Conselhos de Classe</option>
              <option value="formacao_pedagogica">Formação / Parada Pedagógica</option>
              <option value="esportivo_comunitario">Gincanas e Esportes</option>
            </select>

            {/* Status */}
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="py-1 px-2.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#384433] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              <option value="todos">Todos os Status</option>
              <option value="realizado">Realizados</option>
              <option value="previsto">Previstos / Agendados</option>
              <option value="cancelado">Cancelados</option>
            </select>

            {/* Bimestre */}
            <select
              value={filtroBimestre}
              onChange={(e) => setFiltroBimestre(e.target.value)}
              className="py-1 px-2.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#252b21] border border-[#ccd8bf] dark:border-[#384433] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              <option value="todos">Todos os Bimestres</option>
              <option value="1">1º Bimestre (Fev - Abr)</option>
              <option value="2">2º Bimestre (Mai - Jul)</option>
              <option value="3">3º Bimestre (Ago - Set)</option>
              <option value="4">4º Bimestre (Out - Dez)</option>
            </select>

            {(filtroCategoria !== "todas" || filtroStatus !== "todos" || filtroBimestre !== "todos" || busca) && (
              <button
                onClick={() => {
                  setFiltroCategoria("todas");
                  setFiltroStatus("todos");
                  setFiltroBimestre("todos");
                  setBusca("");
                }}
                className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline ml-auto font-medium cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>

          {/* Tabela de Eventos */}
          <div
            id="tabela-eventos-wrapper"
            className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100/70 dark:bg-[#252b21] border-b border-[#ccd8bf] dark:border-[#384433] text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Data & Horário</th>
                    <th className="py-3 px-4">Evento / Atividade</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4">Ref. Letiva / Local</th>
                    <th className="py-3 px-4 text-center">C.H.</th>
                    <th className="py-3 px-4 text-center">Presença</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                  {eventosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-neutral-500 dark:text-neutral-400">
                        Nenhum sábado letivo ou evento escolar encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    eventosFiltrados.map((ev) => {
                      const badgeCat = getBadgeCategoriaEvento(ev.tipo);
                      const badgeSt = getBadgeStatusEvento(ev.status);
                      const isExpandido = eventoExpandidoId === ev.id;

                      const totalPresentes =
                        ev.participantes?.filter((p) => p.status === "presente").length || 0;
                      const totalConvocados =
                        ev.participantes?.filter((p) => p.status !== "dispensado").length || 0;
                      const percPresenca =
                        totalConvocados > 0 ? Math.round((totalPresentes / totalConvocados) * 100) : 100;

                      return (
                        <React.Fragment key={ev.id}>
                          <tr
                            className={`hover:bg-neutral-50/80 dark:hover:bg-[#252b21]/70 transition-colors ${
                              isExpandido ? "bg-emerald-50/30 dark:bg-emerald-950/20" : ""
                            }`}
                          >
                            {/* Data & Horário */}
                            <td className="py-3.5 px-4 font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                <div>
                                  <div className="font-bold">{formatDateBR(ev.data)}</div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                    {ev.horarioInicio} às {ev.horarioFim}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Evento / Atividade */}
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-neutral-900 dark:text-white max-w-xs sm:max-w-md">
                                {ev.titulo}
                              </div>
                              {ev.observacoes && (
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">
                                  {ev.observacoes}
                                </div>
                              )}
                            </td>

                            {/* Categoria */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${badgeCat.bg} ${badgeCat.text} ${badgeCat.border}`}
                              >
                                {badgeCat.label}
                              </span>
                            </td>

                            {/* Ref. Letiva / Local */}
                            <td className="py-3.5 px-4 text-neutral-700 dark:text-neutral-300">
                              <div className="font-medium">{ev.diaSemanaReferencia || "—"}</div>
                              <div className="text-[10px] text-neutral-400 flex items-center gap-1 mt-0.5 line-clamp-1">
                                <MapPin className="w-3 h-3 flex-shrink-0" />
                                <span>{ev.local}</span>
                              </div>
                            </td>

                            {/* Carga Horária */}
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-bold">
                                {ev.cargaHorariaMin / 60}h
                              </span>
                            </td>

                            {/* Presença */}
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <div className="inline-flex flex-col items-center">
                                <span className="font-bold text-neutral-900 dark:text-white">
                                  {totalPresentes} / {totalConvocados}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold ${
                                    percPresenca >= 90
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : percPresenca >= 75
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-rose-600 dark:text-rose-400"
                                  }`}
                                >
                                  {percPresenca}%
                                </span>
                              </div>
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeSt.bg} ${badgeSt.text} ${badgeSt.border}`}
                              >
                                {badgeSt.label}
                              </span>
                            </td>

                            {/* Ações */}
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  id={`btn-expandir-${ev.id}`}
                                  onClick={() => setEventoExpandidoId(isExpandido ? null : ev.id)}
                                  title={isExpandido ? "Recolher detalhes" : "Ver frequência e chamada nominal"}
                                  className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/40 text-neutral-700 dark:text-neutral-300 hover:text-emerald-700 transition-colors cursor-pointer"
                                >
                                  {isExpandido ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* Linha Expansível: Detalhes & Relação Nominal da Equipe */}
                          {isExpandido && (
                            <tr className="bg-emerald-50/20 dark:bg-emerald-950/10 border-b border-[#ccd8bf] dark:border-[#384433]">
                              <td colSpan={8} className="p-4 sm:p-5">
                                <div className="space-y-4">
                                  {/* Barra Superior do Evento Expandido */}
                                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1e221b] p-3.5 rounded-xl border border-[#ccd8bf] dark:border-[#384433]">
                                    <div>
                                      <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                                        <span>Relação de Frequência & Participação dos Servidores</span>
                                        <span className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                                          ({ev.participantes.length} vinculados)
                                        </span>
                                      </h4>
                                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                        Público-Alvo: <strong>{ev.publicoAlvo}</strong> • Local:{" "}
                                        <strong>{ev.local}</strong>
                                      </p>
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap">
                                      <button
                                        id={`btn-chamada-${ev.id}`}
                                        onClick={() => {
                                          setEventoParaChamada({ ...ev });
                                          setFiltroNomeChamada("");
                                          setModalChamadaAberto(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#165131] hover:bg-[#124228] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Registrar / Editar Frequência</span>
                                      </button>

                                      <button
                                        id={`btn-sinc-banco-${ev.id}`}
                                        onClick={() => handleSincronizarHoras(ev)}
                                        title="Lança as presenças como créditos de horas e faltas no Banco de Horas da escola"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 text-xs font-bold transition-all cursor-pointer"
                                      >
                                        <RefreshCw className="w-3.5 h-3.5" />
                                        <span>Integrar ao Banco de Horas</span>
                                      </button>

                                      <button
                                        id={`btn-ata-presenca-${ev.id}`}
                                        onClick={() => {
                                          setEventoParaAta(ev);
                                          setModalAtaAberto(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 text-xs font-bold transition-all cursor-pointer"
                                      >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>Ata de Frequência para Assinatura</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setEventoEmEdicao(ev);
                                          setModalEventoAberto(true);
                                        }}
                                        className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 transition-colors"
                                        title="Editar Informações do Evento"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>

                                      <button
                                        onClick={() => handleExcluirEventoClick(ev)}
                                        className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 text-rose-700 dark:text-rose-400 transition-colors"
                                        title="Excluir Evento"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Grid Nominal de Servidores */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-96 overflow-y-auto pr-1">
                                    {ev.participantes.map((part) => {
                                      const func = state.funcionarios.find((f) => f.id === part.funcionarioId);
                                      if (!func) return null;
                                      const badgeP = getBadgeStatusParticipacao(part.status);

                                      return (
                                        <div
                                          key={part.funcionarioId}
                                          className="bg-white dark:bg-[#1e221b] p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2"
                                        >
                                          <div className="min-w-0 flex-1">
                                            <div className="font-bold text-xs text-neutral-900 dark:text-white truncate">
                                              {func.nome}
                                            </div>
                                            <div className="text-[10px] text-neutral-400 truncate">
                                              BM {func.bm || "—"} • {func.cargo || "Docente"}
                                            </div>
                                            {part.observacao && (
                                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400 italic truncate mt-0.5">
                                                {part.observacao}
                                              </div>
                                            )}
                                          </div>

                                          <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                            <span
                                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${badgeP.bg} ${badgeP.text} ${badgeP.border}`}
                                            >
                                              {badgeP.label}
                                            </span>
                                            {part.status === "presente" && (
                                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                +{part.minutosComputados / 60}h creditadas
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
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
        </>
      ) : (
        /* Quadro Consolidado por Servidor */
        <div
          id="quadro-servidores-sabados"
          className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs overflow-hidden"
        >
          <div className="p-4 bg-neutral-50/70 dark:bg-[#252b21] border-b border-[#ccd8bf] dark:border-[#384433] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-black text-sm text-neutral-900 dark:text-white">
                Quadro Geral de Frequência e Horas em Sábados Letivos (2026)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Acompanhe o cumprimento da carga horária de sábados letivos por cada servidor da EMDRA.
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Quadro de Servidores</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-100/50 dark:bg-[#252b21]/50 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Servidor(a)</th>
                  <th className="py-3 px-4">Cargo / BM</th>
                  <th className="py-3 px-4 text-center">Presenças</th>
                  <th className="py-3 px-4 text-center">Atestados</th>
                  <th className="py-3 px-4 text-center">Faltas a Repor</th>
                  <th className="py-3 px-4 text-center">Dispensas</th>
                  <th className="py-3 px-4 text-center">Horas Cumpridas</th>
                  <th className="py-3 px-4 text-center">Assiduidade</th>
                  <th className="py-3 px-4 text-center">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                {stats.resumoPorServidor
                  .filter((r) => {
                    if (!busca.trim()) return true;
                    const term = busca.toLowerCase();
                    return (
                      r.funcionario.nome.toLowerCase().includes(term) ||
                      (r.funcionario.bm || "").toLowerCase().includes(term) ||
                      (r.funcionario.cargo || "").toLowerCase().includes(term)
                    );
                  })
                  .map((res) => {
                    return (
                      <tr
                        key={res.funcionario.id}
                        className="hover:bg-neutral-50/80 dark:hover:bg-[#252b21]/60 transition-colors"
                      >
                        <td className="py-3 px-4 font-bold text-neutral-900 dark:text-white">
                          {res.funcionario.nome}
                        </td>
                        <td className="py-3 px-4 text-neutral-500 dark:text-neutral-400">
                          {res.funcionario.cargo || "Docente"} • BM {res.funcionario.bm || "—"}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700 dark:text-emerald-400">
                          {res.totalPresente}
                        </td>
                        <td className="py-3 px-4 text-center text-sky-700 dark:text-sky-400 font-medium">
                          {res.totalAusenteJustificado}
                        </td>
                        <td className="py-3 px-4 text-center font-bold">
                          {res.totalAusenteInjustificado > 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                              {res.totalAusenteInjustificado}
                            </span>
                          ) : (
                            <span className="text-neutral-400">0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center text-neutral-500">{res.totalDispensado}</td>
                        <td className="py-3 px-4 text-center font-bold text-neutral-900 dark:text-white">
                          {res.totalMinutosCumpridos / 60}h
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <div className="w-16 h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  res.percentualPresenca >= 90
                                    ? "bg-emerald-600"
                                    : res.percentualPresenca >= 75
                                    ? "bg-amber-500"
                                    : "bg-rose-600"
                                }`}
                                style={{ width: `${res.percentualPresenca}%` }}
                              />
                            </div>
                            <span className="font-bold text-[11px]">{res.percentualPresenca}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {res.temPendencia ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                              Reposição Pendente
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                              Em Dia
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Novo / Editar Sábado Letivo ou Evento */}
      {modalEventoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1e221b] w-full max-w-xl rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-[#252b21]">
              <h3 className="font-bold text-neutral-900 dark:text-white text-base flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[#165131]" />
                <span>{eventoEmEdicao ? "Editar Sábado Letivo / Evento" : "Novo Sábado Letivo / Evento Escolar"}</span>
              </h3>
              <button
                onClick={() => setModalEventoAberto(false)}
                className="p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarEventoForm} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  Título do Evento / Atividade:
                </label>
                <input
                  name="titulo"
                  type="text"
                  required
                  defaultValue={eventoEmEdicao?.titulo || ""}
                  placeholder="Ex: Sábado Letivo - Reposição de Segunda-feira"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">Data:</label>
                  <input
                    name="data"
                    type="date"
                    required
                    defaultValue={eventoEmEdicao?.data || hoje}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Categoria:
                  </label>
                  <select
                    name="tipo"
                    defaultValue={eventoEmEdicao?.tipo || "sabado_letivo"}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  >
                    <option value="sabado_letivo">Sábado Letivo (Reposição de Aulas)</option>
                    <option value="evento_cultural">Evento Comunitário / Cultural</option>
                    <option value="reuniao_pais_conselho">Reunião de Pais / Conselho de Classe</option>
                    <option value="formacao_pedagogica">Parada Pedagógica / Formação</option>
                    <option value="esportivo_comunitario">Jogos / Gincana da Primavera</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Dia Referência:
                  </label>
                  <input
                    name="diaSemanaReferencia"
                    type="text"
                    defaultValue={eventoEmEdicao?.diaSemanaReferencia || "Quarta-feira"}
                    placeholder="Ex: Quarta-feira"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Horário Início:
                  </label>
                  <input
                    name="horarioInicio"
                    type="time"
                    defaultValue={eventoEmEdicao?.horarioInicio || "07:30"}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Horário Fim:
                  </label>
                  <input
                    name="horarioFim"
                    type="time"
                    defaultValue={eventoEmEdicao?.horarioFim || "11:30"}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Carga Horária (Minutos):
                  </label>
                  <select
                    name="cargaHorariaMin"
                    defaultValue={eventoEmEdicao?.cargaHorariaMin || 240}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  >
                    <option value={180}>3 horas (180 min)</option>
                    <option value={240}>4 horas (240 min) - Padrão EMDRA</option>
                    <option value={300}>5 horas (300 min) - Integral</option>
                    <option value={360}>6 horas (360 min)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">Status:</label>
                  <select
                    name="status"
                    defaultValue={eventoEmEdicao?.status || "previsto"}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                  >
                    <option value="previsto">Previsto / Agendado</option>
                    <option value="realizado">Realizado</option>
                    <option value="cancelado">Cancelado / Transferido</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  Local na Escola:
                </label>
                <input
                  name="local"
                  type="text"
                  defaultValue={eventoEmEdicao?.local || "Salas de aula e Pátio da EMDRA"}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  Público-Alvo:
                </label>
                <input
                  name="publicoAlvo"
                  type="text"
                  defaultValue={eventoEmEdicao?.publicoAlvo || "Estudantes, Professores e Famílias"}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  Observações e Planejamento:
                </label>
                <textarea
                  name="observacoes"
                  rows={2}
                  defaultValue={eventoEmEdicao?.observacoes || ""}
                  placeholder="Orientações aos professores, objetivos pedagógicos da reposição..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setModalEventoAberto(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-[#165131] hover:bg-[#124228] text-white rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  Salvar Evento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Chamada e Frequência Rápida dos Servidores */}
      {modalChamadaAberto && eventoParaChamada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1e221b] w-full max-w-3xl rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#252b21] flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-neutral-900 dark:text-white">
                  Controle de Chamada: {eventoParaChamada.titulo}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Data: {formatDateBR(eventoParaChamada.data)} • Carga Horária: {eventoParaChamada.cargaHorariaMin / 60}h
                </p>
              </div>
              <button
                onClick={() => setModalChamadaAberto(false)}
                className="p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ações Rápidas de Marcação */}
            <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between flex-wrap gap-2 bg-emerald-50/40 dark:bg-emerald-950/20">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleMarcarTodosPresentes}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Marcar Todos Presentes</span>
                </button>
              </div>

              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Filtrar servidor..."
                  value={filtroNomeChamada}
                  onChange={(e) => setFiltroNomeChamada(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            {/* Lista Nominal */}
            <div className="p-5 overflow-y-auto space-y-2 flex-1 divide-y divide-neutral-100 dark:divide-neutral-800/60">
              {funcionariosAtivos
                .filter((f) => {
                  if (!filtroNomeChamada.trim()) return true;
                  return f.nome.toLowerCase().includes(filtroNomeChamada.toLowerCase());
                })
                .map((func) => {
                  const part = eventoParaChamada.participantes.find((p) => p.funcionarioId === func.id);
                  const statusAtual: StatusParticipacao = part?.status || "presente";

                  return (
                    <div
                      key={func.id}
                      className="pt-2 pb-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-neutral-900 dark:text-white">{func.nome}</div>
                        <div className="text-[10px] text-neutral-400">
                          BM {func.bm || "—"} • {func.cargo || "Docente"}
                        </div>
                      </div>

                      {/* Botões de Status */}
                      <div className="flex items-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleAlterarStatusServidor(func.id, "presente")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            statusAtual === "presente"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-emerald-50"
                          }`}
                        >
                          Presente
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAlterarStatusServidor(func.id, "ausente_justificado")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            statusAtual === "ausente_justificado"
                              ? "bg-sky-600 text-white shadow-xs"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-sky-50"
                          }`}
                        >
                          Atestado / Justificado
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAlterarStatusServidor(func.id, "ausente_injustificado")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            statusAtual === "ausente_injustificado"
                              ? "bg-rose-600 text-white shadow-xs"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-rose-50"
                          }`}
                        >
                          Falta (A Repor)
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAlterarStatusServidor(func.id, "dispensado")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            statusAtual === "dispensado"
                              ? "bg-neutral-600 text-white shadow-xs"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200"
                          }`}
                        >
                          Dispensado
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-[#252b21]">
              <span className="text-xs text-neutral-500">
                Lançamentos registrados no histórico oficial do evento.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalChamadaAberto(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSalvarChamada}
                  className="px-5 py-2 text-xs font-bold bg-[#165131] hover:bg-[#124228] text-white rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  Confirmar e Salvar Chamada
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Folha de Frequência Oficial / Ata para Assinatura (Impressão SMED/EMDRA) */}
      {modalAtaAberto && eventoParaAta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1e221b] w-full max-w-4xl rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#252b21] flex items-center justify-between no-print">
              <div>
                <h3 className="font-bold text-base text-neutral-900 dark:text-white flex items-center gap-2">
                  <Printer className="w-5 h-5 text-[#165131]" />
                  <span>Ata Oficial de Frequência de Sábado Letivo / Evento Escolar</span>
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Documento pronto para impressão e coleta de assinaturas para a pasta de sábados letivos da secretaria.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#165131] text-white text-xs font-bold hover:bg-[#124228] transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir Folha</span>
                </button>
                <button
                  onClick={() => setModalAtaAberto(false)}
                  className="p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Conteúdo Imprimível */}
            <div className="p-8 overflow-y-auto space-y-6 text-neutral-900 bg-white font-sans printable-content">
              {/* Cabeçalho Institucional */}
              <div className="border-b-2 border-neutral-900 pb-4 text-center space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                  Prefeitura Municipal de Belo Horizonte • Secretaria Municipal de Educação
                </div>
                <h2 className="text-lg font-black uppercase text-neutral-900">
                  Escola Municipal Deputado Renato Azeredo (EMDRA)
                </h2>
                <div className="text-xs font-semibold text-neutral-700">
                  DIRE VENDA NOVA • REGISTRO OFICIAL DE SÁBADOS LETIVOS E EVENTOS ESCOLARES 2026
                </div>
              </div>

              {/* Informações da Atividade */}
              <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-300 text-xs space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="font-bold text-neutral-600">DATA:</span>{" "}
                    <span className="font-extrabold">{formatDateBR(eventoParaAta.data)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-neutral-600">HORÁRIO:</span>{" "}
                    <span className="font-extrabold">
                      {eventoParaAta.horarioInicio} às {eventoParaAta.horarioFim}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-neutral-600">CARGA HORÁRIA:</span>{" "}
                    <span className="font-extrabold">{eventoParaAta.cargaHorariaMin / 60} horas</span>
                  </div>
                  <div>
                    <span className="font-bold text-neutral-600">REF. LETIVA:</span>{" "}
                    <span className="font-extrabold">{eventoParaAta.diaSemanaReferencia || "Sábado Letivo"}</span>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-neutral-600">ATIVIDADE / EVENTO:</span>{" "}
                  <span className="font-extrabold text-sm">{eventoParaAta.titulo}</span>
                </div>
                <div>
                  <span className="font-bold text-neutral-600">LOCAL:</span> <span>{eventoParaAta.local}</span>
                </div>
                {eventoParaAta.observacoes && (
                  <div>
                    <span className="font-bold text-neutral-600">OBJETIVOS PEDAGÓGICOS:</span>{" "}
                    <span>{eventoParaAta.observacoes}</span>
                  </div>
                )}
              </div>

              {/* Tabela de Assinaturas */}
              <div>
                <table className="w-full text-left border-collapse border border-neutral-300 text-xs">
                  <thead>
                    <tr className="bg-neutral-100 text-neutral-800 font-bold border-b border-neutral-300">
                      <th className="py-2 px-2 border-r border-neutral-300 w-10 text-center">Nº</th>
                      <th className="py-2 px-3 border-r border-neutral-300 w-24">BM</th>
                      <th className="py-2 px-3 border-r border-neutral-300">Nome do(a) Servidor(a)</th>
                      <th className="py-2 px-3 border-r border-neutral-300 w-44">Cargo / Função</th>
                      <th className="py-2 px-3 border-r border-neutral-300 w-28 text-center">Situação</th>
                      <th className="py-2 px-3 border-neutral-300 w-56 text-center">Assinatura do Servidor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-300">
                    {funcionariosAtivos.map((func, idx) => {
                      const part = eventoParaAta.participantes.find((p) => p.funcionarioId === func.id);
                      const status = part?.status || "presente";

                      return (
                        <tr key={func.id} className="h-9">
                          <td className="py-1 px-2 border-r border-neutral-300 text-center font-bold text-neutral-500">
                            {idx + 1}
                          </td>
                          <td className="py-1 px-3 border-r border-neutral-300 font-mono text-[11px]">
                            {func.bm || "—"}
                          </td>
                          <td className="py-1 px-3 border-r border-neutral-300 font-semibold">{func.nome}</td>
                          <td className="py-1 px-3 border-r border-neutral-300 text-[11px] text-neutral-600">
                            {func.cargo || "Docente"}
                          </td>
                          <td className="py-1 px-3 border-r border-neutral-300 text-center text-[10px] font-bold">
                            {status === "presente" ? (
                              <span className="text-emerald-800">Presente</span>
                            ) : status === "ausente_justificado" ? (
                              <span className="text-sky-800">Atestado Médico</span>
                            ) : status === "ausente_injustificado" ? (
                              <span className="text-rose-800">Falta a Repor</span>
                            ) : (
                              <span className="text-neutral-500">Dispensado</span>
                            )}
                          </td>
                          <td className="py-1 px-3 border-neutral-300 text-center">
                            {status === "presente" ? (
                              <div className="border-b border-neutral-400 w-full h-4 mt-2"></div>
                            ) : (
                              <span className="text-[10px] text-neutral-400 italic">
                                {status === "ausente_justificado"
                                  ? "Licença / Atestado"
                                  : status === "dispensado"
                                  ? "Revezamento"
                                  : "Ausente"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Termo de Encerramento e Assinatura da Direção */}
              <div className="pt-8 border-t border-neutral-300 flex justify-between items-end text-xs">
                <div className="space-y-1">
                  <div>Belo Horizonte, {formatDateBR(eventoParaAta.data)}.</div>
                  <div className="text-neutral-500 text-[11px]">
                    Arquivo: Secretaria Escolar / Caixa Escolar EMDRA
                  </div>
                </div>

                <div className="text-center space-y-1 w-64">
                  <div className="border-b border-neutral-900 pb-1"></div>
                  <div className="font-bold">Marcio Ramos da Silva</div>
                  <div className="text-[11px] text-neutral-600">Diretor Escolar • BM 0741837</div>
                  <div className="text-[10px] text-neutral-500">EMDRA - Venda Nova</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
