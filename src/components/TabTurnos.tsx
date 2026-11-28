import React, { useState, useMemo } from "react";
import {
  Clock,
  Sun,
  Sunset,
  Moon,
  Users,
  Search,
  Filter,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Printer,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
  Sparkles,
  UserCheck,
  Building,
  Briefcase,
  Layers,
  ArrowUpDown,
  Trash2,
  UserMinus,
} from "lucide-react";
import { AppState, Funcionario, Turno } from "../types";
import {
  LISTA_TURNOS,
  agruparPorTurno,
  resolverTurnoFuncionario,
  GrupoTurnoDetalhado,
  ServidorNoTurno,
} from "../utils/turnosUtils";
import { formatMinutes, formatDateBR, getTodayISO } from "../utils/dateUtils";

interface TabTurnosProps {
  state: AppState;
  onEditarFuncionario: (id: string, updates: Partial<Funcionario>) => Promise<boolean>;
  onExcluirFuncionario: (id: string, apagarHistorico: boolean) => Promise<boolean>;
  onAlternarAtivo?: (id: string) => Promise<boolean>;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onNavigateToEquipe?: (funcionarioId?: string) => void;
}

type ModoVisualizacao = "secoes" | "colunas";

export const TabTurnos: React.FC<TabTurnosProps> = ({
  state,
  onEditarFuncionario,
  onExcluirFuncionario,
  onAlternarAtivo,
  onShowToast,
  onNavigateToEquipe,
}) => {
  const [busca, setBusca] = useState<string>("");
  const [filtroTurnoAtivo, setFiltroTurnoAtivo] = useState<string>("todos");
  const [apenasAtivos, setApenasAtivos] = useState<boolean>(true);
  const [modoVisualizacao, setModoVisualizacao] = useState<ModoVisualizacao>("secoes");
  const [secoesExpandidas, setSecoesExpandidas] = useState<Record<Turno, boolean>>({
    Manhã: true,
    Tarde: true,
    Integral: true,
    Extensão: true,
    Noite: true,
  });

  // Estado para modal/popover de troca de turno
  const [servidorMover, setServidorMover] = useState<Funcionario | null>(null);
  const [novoTurnoEscolhido, setNovoTurnoEscolhido] = useState<Turno>("Manhã");
  const [isSalvandoTurno, setIsSalvandoTurno] = useState<boolean>(false);

  // Estado para exclusão/desligamento de servidor que não faz mais parte da escola
  const [servidorParaApagar, setServidorParaApagar] = useState<Funcionario | null>(null);
  const [isApagando, setIsApagando] = useState<boolean>(false);

  const hojeFormatado = formatDateBR(getTodayISO());

  // Dados agrupados por turno
  const turnosAgrupados = useMemo(() => {
    return agruparPorTurno(state, busca, apenasAtivos);
  }, [state, busca, apenasAtivos]);

  // Estatísticas gerais
  const totalGeralServidores = useMemo(() => {
    return (Object.values(turnosAgrupados) as GrupoTurnoDetalhado[]).reduce(
      (acc, g) => acc + g.servidores.length,
      0
    );
  }, [turnosAgrupados]);

  const totalGeralAusentesHoje = useMemo(() => {
    return (Object.values(turnosAgrupados) as GrupoTurnoDetalhado[]).reduce(
      (acc, g) => acc + g.ausentesHoje,
      0
    );
  }, [turnosAgrupados]);

  // Alterna expansão de uma seção
  const toggleSecao = (turno: Turno) => {
    setSecoesExpandidas((prev) => ({
      ...prev,
      [turno]: !prev[turno],
    }));
  };

  // Executa troca de turno de um servidor
  const handleConfirmarTrocaTurno = async (funcId: string, novoTurno: Turno) => {
    setIsSalvandoTurno(true);
    const targetFunc = state.funcionarios.find((f) => f.id === funcId);
    const ok = await onEditarFuncionario(funcId, { turno: novoTurno });
    setIsSalvandoTurno(false);

    if (ok) {
      onShowToast(
        "sucesso",
        `Turno de ${targetFunc?.nome.split(" ")[0] || "servidor"} alterado para ${novoTurno} com sucesso!`
      );
      setServidorMover(null);
    } else {
      onShowToast("erro", "Não foi possível atualizar o turno do servidor.");
    }
  };

  // Contagem de registros históricos do servidor selecionado para apagar
  const totalRegistrosDoServidor = useMemo(() => {
    if (!servidorParaApagar) return 0;
    return state.registros.filter((r) => r.funcionarioId === servidorParaApagar.id).length;
  }, [state.registros, servidorParaApagar]);

  // Executa a exclusão definitiva do professor que não faz mais parte da escola
  const handleConfirmarApagarDefinitivo = async (func: Funcionario) => {
    setIsApagando(true);
    const ok = await onExcluirFuncionario(func.id, true);
    setIsApagando(false);
    if (ok) {
      setServidorParaApagar(null);
    }
  };

  // Alternativa: apenas marcar como inativo (ex-servidor / afastamento)
  const handleInativarServidor = async (func: Funcionario) => {
    setIsApagando(true);
    if (onAlternarAtivo) {
      const ok = await onAlternarAtivo(func.id);
      setIsApagando(false);
      if (ok) {
        setServidorParaApagar(null);
      }
    } else {
      const ok = await onEditarFuncionario(func.id, { ativo: false });
      setIsApagando(false);
      if (ok) {
        onShowToast("info", `Professor(a) ${func.nome} marcado(a) como inativo(a).`);
        setServidorParaApagar(null);
      }
    }
  };

  // Helper de ícone por turno
  const getIconeTurno = (turno: Turno, className = "w-4 h-4") => {
    switch (turno) {
      case "Manhã":
        return <Sun className={className} />;
      case "Tarde":
        return <Sunset className={className} />;
      case "Integral":
        return <Clock className={className} />;
      case "Extensão":
        return <Layers className={className} />;
      case "Noite":
        return <Moon className={className} />;
      default:
        return <Clock className={className} />;
    }
  };

  // Lista dos turnos filtrados para exibição
  const turnosExibidos = useMemo(() => {
    if (filtroTurnoAtivo === "todos") {
      return LISTA_TURNOS;
    }
    return LISTA_TURNOS.filter((t) => t.id === filtroTurnoAtivo);
  }, [filtroTurnoAtivo]);

  return (
    <div id="tab-turnos-container" className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Cabeçalho da Página */}
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#3d5028]/10 dark:bg-[#88b056]/20 text-[#3d5028] dark:text-[#88b056] flex items-center justify-center shrink-0 shadow-xs">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-neutral-900 dark:text-neutral-50">
                  Turnos de Trabalho
                </h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#3d5028]/10 dark:bg-[#88b056]/20 text-[#3d5028] dark:text-[#88b056] font-bold">
                  {totalGeralServidores} {totalGeralServidores === 1 ? "servidor" : "servidores"}
                </span>
                {totalGeralAusentesHoje > 0 && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {totalGeralAusentesHoje} ausente{totalGeralAusentesHoje > 1 ? "s" : ""} hoje
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Escala e distribuição dos servidores da Escola Municipal Deputado Renato Azeredo por turno
              </p>
            </div>
          </div>

          {/* Botões de Ação Superior */}
          <div className="flex items-center gap-2 self-end md:self-auto flex-wrap no-print">
            {/* Alternador de Modo de Visualização */}
            <div className="inline-flex rounded-xl bg-neutral-100 dark:bg-neutral-800 p-1 border border-neutral-200 dark:border-neutral-700 text-xs">
              <button
                id="btn-view-secoes"
                type="button"
                onClick={() => setModoVisualizacao("secoes")}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  modoVisualizacao === "secoes"
                    ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-white font-bold shadow-2xs"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900"
                }`}
                title="Visualização em Lista por Seções"
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Seções</span>
              </button>
              <button
                id="btn-view-colunas"
                type="button"
                onClick={() => setModoVisualizacao("colunas")}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  modoVisualizacao === "colunas"
                    ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-white font-bold shadow-2xs"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900"
                }`}
                title="Visualização em Colunas Lado a Lado"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Quadro</span>
              </button>
            </div>

            {/* Botão de Imprimir */}
            <button
              id="btn-imprimir-turnos"
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-[#3d5028] hover:bg-[#2f3e1f] dark:bg-[#6c8849] dark:hover:bg-[#7ea055] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="Imprimir quadro de turnos da escola"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Escala</span>
            </button>
          </div>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="mt-5 pt-4 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 no-print">
          {/* Campo de Busca */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-busca-turnos"
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, BM, cargo ou lotação..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#3d5028]"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 text-xs"
              >
                ×
              </button>
            )}
          </div>

          {/* Filtro Ativo / Inativo */}
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none">
              <input
                id="checkbox-apenas-ativos"
                type="checkbox"
                checked={apenasAtivos}
                onChange={(e) => setApenasAtivos(e.target.checked)}
                className="rounded text-[#3d5028] focus:ring-[#3d5028] w-4 h-4 cursor-pointer"
              />
              <span>Apenas servidores ativos</span>
            </label>
          </div>
        </div>
      </div>

      {/* Cards de Resumo por Turno (KPIs Rápidos) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 no-print">
        {LISTA_TURNOS.map((info) => {
          const dados = turnosAgrupados[info.id];
          const isFiltroAtivo = filtroTurnoAtivo === info.id;
          const totalNoTurno = dados?.servidores.length || 0;
          const porcentagem =
            totalGeralServidores > 0
              ? Math.round((totalNoTurno / totalGeralServidores) * 100)
              : 0;

          return (
            <button
              key={info.id}
              id={`card-filtro-turno-${info.id}`}
              type="button"
              onClick={() =>
                setFiltroTurnoAtivo(filtroTurnoAtivo === info.id ? "todos" : info.id)
              }
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                isFiltroAtivo
                  ? "bg-white dark:bg-[#1e221b] ring-2 ring-[#3d5028] dark:ring-[#88b056] shadow-md border-transparent"
                  : "bg-white dark:bg-[#1e221b] border-[#e2e6dd] dark:border-[#333a2d] hover:border-[#3d5028]/40 hover:shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-lg ${info.tagCor.badgeBg} ${info.tagCor.badgeText}`}
                >
                  {getIconeTurno(info.id, "w-3.5 h-3.5")}
                  {info.id}
                </span>
                <span className="text-[11px] font-mono text-neutral-400">
                  {porcentagem}%
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <span className="text-2xl font-black tracking-tight text-neutral-900 dark:text-neutral-50 font-mono">
                  {totalNoTurno}
                </span>
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                  {totalNoTurno === 1 ? "servidor" : "servidores"}
                </span>
              </div>

              <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400">
                <span className="truncate">{info.horarioPrevisto}</span>
                {dados?.ausentesHoje > 0 && (
                  <span className="text-amber-600 dark:text-amber-400 font-bold shrink-0">
                    {dados.ausentesHoje} aus.
                  </span>
                )}
              </div>

              {isFiltroAtivo && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#3d5028] dark:bg-[#88b056]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Barra de Filtro de Turno Rápido */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 shrink-0 mr-1 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5" />
          Filtrar:
        </span>
        <button
          type="button"
          onClick={() => setFiltroTurnoAtivo("todos")}
          className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
            filtroTurnoAtivo === "todos"
              ? "bg-[#3d5028] dark:bg-[#88b056] text-white shadow-2xs"
              : "bg-white dark:bg-[#1e221b] text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100"
          }`}
        >
          Todos os Turnos ({totalGeralServidores})
        </button>

        {LISTA_TURNOS.map((t) => {
          const count = turnosAgrupados[t.id]?.servidores.length || 0;
          const isAtivo = filtroTurnoAtivo === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFiltroTurnoAtivo(t.id)}
              className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                isAtivo
                  ? "bg-[#3d5028] dark:bg-[#88b056] text-white shadow-2xs"
                  : "bg-white dark:bg-[#1e221b] text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100"
              }`}
            >
              {getIconeTurno(t.id, "w-3.5 h-3.5")}
              <span>{t.id}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isAtivo
                    ? "bg-white/20 text-white"
                    : "bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* VISUALIZAÇÃO: 1. MODO SEÇÕES AGRUPADAS */}
      {modoVisualizacao === "secoes" && (
        <div className="space-y-4">
          {turnosExibidos.map((info) => {
            const grupo = turnosAgrupados[info.id];
            const isExpandido = secoesExpandidas[info.id];
            const servidores = grupo?.servidores || [];

            return (
              <div
                key={info.id}
                id={`secao-turno-${info.id}`}
                className="bg-white dark:bg-[#1e221b] rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] overflow-hidden shadow-xs"
              >
                {/* Cabeçalho da Seção do Turno */}
                <div
                  onClick={() => toggleSecao(info.id)}
                  className="px-4 sm:px-6 py-4 flex items-center justify-between cursor-pointer select-none bg-[#fbfcf9] dark:bg-[#252a22] border-b border-neutral-100 dark:border-neutral-800/80 hover:bg-neutral-50 dark:hover:bg-[#2a3027] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${info.tagCor.badgeBg} ${info.tagCor.badgeText}`}
                    >
                      {getIconeTurno(info.id, "w-5 h-5")}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                          {info.nome}
                        </h2>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${info.tagCor.badgeBg} ${info.tagCor.badgeText}`}
                        >
                          {servidores.length} {servidores.length === 1 ? "servidor" : "servidores"}
                        </span>
                        {grupo?.ausentesHoje > 0 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {grupo.ausentesHoje} ausente hoje
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Horário: <strong className="text-neutral-700 dark:text-neutral-300">{info.horarioPrevisto}</strong> • {info.descricao}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Expandir ou recolher"
                      className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-200/40"
                    >
                      {isExpandido ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Conteúdo da Seção (Grid de Servidores) */}
                {isExpandido && (
                  <div className="p-4 sm:p-6">
                    {servidores.length === 0 ? (
                      <div className="p-8 text-center rounded-xl bg-neutral-50 dark:bg-neutral-900/40 border border-dashed border-neutral-200 dark:border-neutral-800">
                        <Users className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 font-medium">
                          Nenhum servidor encontrado neste turno para os filtros atuais.
                        </p>
                        <p className="text-[11px] text-neutral-400 mt-1">
                          Você pode transferir servidores de outros turnos clicando no botão "Mover Turno".
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {servidores.map((item) => {
                          const f = item.funcionario;
                          return (
                            <div
                              key={f.id}
                              id={`card-servidor-turno-${f.id}`}
                              className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#fbfcf9]/70 dark:bg-[#181b16] hover:border-[#3d5028]/50 hover:shadow-xs transition-all flex flex-col justify-between gap-3 group"
                            >
                              {/* Topo do card do servidor */}
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                      <span>{f.nome}</span>
                                      {!f.ativo && (
                                        <span className="text-[9px] px-1.5 py-0.2 bg-neutral-200 text-neutral-600 rounded font-normal">
                                          Inativo
                                        </span>
                                      )}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                      {f.bm && (
                                        <span className="font-mono text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                                          BM: {f.bm}
                                        </span>
                                      )}
                                      {f.lotacao && (
                                        <span>• {f.lotacao}</span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Badge de Presença Hoje */}
                                  {item.statusHoje.ausente ? (
                                    <span
                                      className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-bold shrink-0 flex items-center gap-1"
                                      title={item.statusHoje.motivo || "Ausente hoje"}
                                    >
                                      <AlertTriangle className="w-3 h-3" />
                                      Ausente
                                    </span>
                                  ) : (
                                    <span
                                      className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold shrink-0 flex items-center gap-1"
                                      title="Presente sem registro de ausência hoje"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      Presente
                                    </span>
                                  )}
                                </div>

                                {/* Cargo e Informações */}
                                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                                  <Briefcase className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">{f.cargo || "Servidor da Educação"}</span>
                                </div>

                                {item.statusHoje.ausente && item.statusHoje.motivo && (
                                  <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg text-[10px] text-amber-800 dark:text-amber-300 truncate">
                                    <strong>Ocorrência hoje:</strong> {item.statusHoje.motivo}
                                  </div>
                                )}
                              </div>

                              {/* Rodapé do card: Saldo de Horas e Botão de Mover */}
                              <div className="pt-2.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                                <div>
                                  <span className="text-[10px] text-neutral-500 block">
                                    Banco de Horas:
                                  </span>
                                  <span
                                    className={`font-mono text-xs font-bold ${
                                      item.saldoMinutos > 0
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : item.saldoMinutos < 0
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-neutral-500"
                                    }`}
                                  >
                                    {formatMinutes(item.saldoMinutos)}
                                  </span>
                                </div>

                                {/* Ações: Mover Turno e Apagar Servidor */}
                                <div className="flex items-center gap-1.5">
                                  <button
                                    id={`btn-mover-turno-${f.id}`}
                                    type="button"
                                    onClick={() => {
                                      setServidorMover(f);
                                      setNovoTurnoEscolhido(item.turnoEfetivo);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#3d5028] dark:text-[#88b056] bg-neutral-100 dark:bg-neutral-800 hover:bg-[#3d5028]/10 dark:hover:bg-[#88b056]/20 transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Alterar turno deste servidor"
                                  >
                                    <ArrowRightLeft className="w-3 h-3" />
                                    <span>Mover Turno</span>
                                  </button>

                                  <button
                                    id={`btn-apagar-servidor-turno-${f.id}`}
                                    type="button"
                                    onClick={() => setServidorParaApagar(f)}
                                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors flex items-center gap-1 cursor-pointer"
                                    title={`Apagar ${f.nome} (não faz mais parte da escola)`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                    <span>Apagar</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* VISUALIZAÇÃO: 2. MODO COLUNAS (QUADRO KANBAN DE TURNOS) */}
      {modoVisualizacao === "colunas" && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-[1100px]">
            {turnosExibidos.map((info) => {
              const grupo = turnosAgrupados[info.id];
              const servidores = grupo?.servidores || [];

              return (
                <div
                  key={info.id}
                  className="flex-1 min-w-[260px] bg-neutral-50 dark:bg-[#181b16] rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col max-h-[750px] shadow-xs"
                >
                  {/* Cabeçalho da Coluna */}
                  <div className="p-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1e221b] rounded-t-2xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`p-1.5 rounded-lg ${info.tagCor.badgeBg} ${info.tagCor.badgeText}`}
                        >
                          {getIconeTurno(info.id, "w-4 h-4")}
                        </span>
                        <h3 className="font-bold text-xs text-neutral-900 dark:text-neutral-100">
                          {info.id}
                        </h3>
                      </div>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                        {servidores.length}
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-500 mt-1">
                      {info.horarioPrevisto}
                    </p>
                  </div>

                  {/* Lista com Scroll */}
                  <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                    {servidores.length === 0 ? (
                      <div className="p-4 text-center text-neutral-400 text-xs italic">
                        Nenhum servidor neste turno
                      </div>
                    ) : (
                      servidores.map((item) => {
                        const f = item.funcionario;
                        return (
                          <div
                            key={f.id}
                            className="p-3 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800 shadow-2xs hover:border-[#3d5028]/50 transition-all text-left"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate flex-1">
                                {f.nome}
                              </h4>
                              {item.statusHoje.ausente ? (
                                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" title="Ausente hoje" />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Presente" />
                              )}
                            </div>

                            <p className="text-[10px] text-neutral-500 truncate mt-0.5">
                              {f.cargo || "Servidor"}
                            </p>

                            <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[10px]">
                              <span
                                className={`font-mono font-bold ${
                                  item.saldoMinutos > 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : item.saldoMinutos < 0
                                    ? "text-red-600 dark:text-red-400"
                                    : "text-neutral-400"
                                }`}
                              >
                                {formatMinutes(item.saldoMinutos)}
                              </span>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setServidorMover(f);
                                    setNovoTurnoEscolhido(item.turnoEfetivo);
                                  }}
                                  className="text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] hover:underline cursor-pointer flex items-center gap-0.5"
                                  title="Alterar turno"
                                >
                                  Mover
                                </button>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                <button
                                  id={`btn-col-apagar-${f.id}`}
                                  type="button"
                                  onClick={() => setServidorParaApagar(f)}
                                  className="text-[10px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer flex items-center gap-0.5"
                                  title={`Apagar ${f.nome} (não faz mais parte da escola)`}
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                  <span>Apagar</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL DE TROCA RÁPIDA DE TURNO */}
      {servidorMover && (
        <div
          id="modal-mover-turno-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSalvandoTurno) {
              setServidorMover(null);
            }
          }}
        >
          <div
            id="modal-mover-turno-content"
            className="bg-white dark:bg-[#1e221b] w-full max-w-md rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
          >
            <div className="p-5 border-b border-neutral-100 dark:border-neutral-800 bg-[#f4f7f2] dark:bg-[#252a22] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#3d5028]/10 text-[#3d5028] dark:text-[#88b056] flex items-center justify-center">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    Alterar Turno do Servidor
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[260px]">
                    {servidorMover.nome}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServidorMover(null)}
                disabled={isSalvandoTurno}
                className="text-neutral-400 hover:text-neutral-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-2">
                  Selecione o novo turno de trabalho:
                </span>
                <div className="space-y-2">
                  {LISTA_TURNOS.map((t) => {
                    const isSelecionado = novoTurnoEscolhido === t.id;
                    const isAtual = resolverTurnoFuncionario(servidorMover) === t.id;

                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setNovoTurnoEscolhido(t.id)}
                        className={`w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                          isSelecionado
                            ? "bg-[#3d5028]/10 dark:bg-[#88b056]/20 border-[#3d5028] dark:border-[#88b056] text-neutral-900 dark:text-white"
                            : "bg-white dark:bg-[#181b16] border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 text-neutral-700 dark:text-neutral-300"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`p-2 rounded-lg ${t.tagCor.badgeBg} ${t.tagCor.badgeText}`}
                          >
                            {getIconeTurno(t.id, "w-4 h-4")}
                          </span>
                          <div>
                            <div className="text-xs font-bold flex items-center gap-1.5">
                              <span>{t.nome}</span>
                              {isAtual && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-normal">
                                  Atual
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-500">
                              {t.horarioPrevisto}
                            </div>
                          </div>
                        </div>

                        {isSelecionado && (
                          <CheckCircle2 className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 bg-neutral-50 dark:bg-neutral-900/50 rounded-xl text-[11px] text-neutral-600 dark:text-neutral-400">
                A alteração será salva e sincronizada automaticamente na nuvem, atualizando a previsão de ausências, painel do dia e as escalas da escola.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setServidorMover(null)}
                  disabled={isSalvandoTurno}
                  className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmarTrocaTurno(servidorMover.id, novoTurnoEscolhido)}
                  disabled={isSalvandoTurno}
                  className="px-5 py-2 bg-[#3d5028] hover:bg-[#2f3e1f] dark:bg-[#6c8849] dark:hover:bg-[#7ea055] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSalvandoTurno ? "Salvando..." : "Confirmar Alteração"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE APAGAR / REMOVER PROFESSOR DA ESCOLA */}
      {servidorParaApagar && (
        <div
          id="modal-apagar-professor-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isApagando) {
              setServidorParaApagar(null);
            }
          }}
        >
          <div
            id="modal-apagar-professor-content"
            className="bg-white dark:bg-[#1e221b] w-full max-w-lg rounded-2xl shadow-2xl border border-red-200 dark:border-red-900/60 overflow-hidden animate-in zoom-in-95"
          >
            {/* Topo do Modal */}
            <div className="p-4 sm:p-5 border-b border-red-100 dark:border-red-950/60 bg-red-50/60 dark:bg-red-950/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 dark:bg-red-900/60 dark:text-red-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    Remover Professor(a) da Escola
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Servidor(a) que não leciona ou não faz mais parte da EMDRA
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServidorParaApagar(null)}
                disabled={isApagando}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 text-xl leading-none cursor-pointer p-1"
                aria-label="Fechar"
              >
                ×
              </button>
            </div>

            {/* Conteúdo do Modal */}
            <div className="p-4 sm:p-6 space-y-4">
              {/* Cartão de Identificação do Servidor Selecionado */}
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#fbfcf9] dark:bg-[#181b16] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-neutral-100">
                      {servidorParaApagar.nome}
                    </h4>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {servidorParaApagar.cargo || "Professor / Servidor"}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                    Turno: {resolverTurnoFuncionario(servidorParaApagar)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-[11px] text-neutral-600 dark:text-neutral-400">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Matrícula / BM:</span>
                    <strong className="font-mono text-neutral-800 dark:text-neutral-200">
                      {servidorParaApagar.bm || "Não informado"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Histórico escolar:</span>
                    <strong className="text-neutral-800 dark:text-neutral-200">
                      {totalRegistrosDoServidor === 0
                        ? "Nenhum registro"
                        : `${totalRegistrosDoServidor} registro${totalRegistrosDoServidor > 1 ? "s" : ""}`}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Mensagem de Orientações */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Como você deseja proceder com o desligamento?
                </p>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                  Você pode <strong>apagar definitivamente</strong> o nome deste servidor da escola ou apenas <strong>inativá-lo</strong> para retirá-lo da escala diária preservando os dados passados.
                </p>
              </div>

              {/* Opções de Ação */}
              <div className="space-y-2.5 pt-1">
                {/* Opção 1: Apagar Definitivamente */}
                <button
                  id="btn-confirmar-apagar-definitivo"
                  type="button"
                  disabled={isApagando}
                  onClick={() => handleConfirmarApagarDefinitivo(servidorParaApagar)}
                  className="w-full p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 text-left transition-colors flex items-center justify-between cursor-pointer group disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-red-900 dark:text-red-200 flex items-center gap-1.5">
                        <span>Apagar Definitivamente da Escola</span>
                        {isApagando && <span className="text-[10px] animate-pulse">Apagando...</span>}
                      </div>
                      <div className="text-[11px] text-red-700/80 dark:text-red-300/80 mt-0.5">
                        Exclui o nome permanentemente da lista de turnos, do quadro da escola e sincroniza na nuvem.
                      </div>
                    </div>
                  </div>
                </button>

                {/* Opção 2: Marcar como Inativo / Ex-servidor */}
                <button
                  id="btn-inativar-professor-turno"
                  type="button"
                  disabled={isApagando}
                  onClick={() => handleInativarServidor(servidorParaApagar)}
                  className="w-full p-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/60 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-left transition-colors flex items-center justify-between cursor-pointer group disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <UserMinus className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        Apenas Marcar como Inativo (Ex-Servidor)
                      </div>
                      <div className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">
                        Retira da escala diária ativa, mas mantém o histórico escolar arquivado para consultas.
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Rodapé do Modal */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  id="btn-cancelar-apagar-professor"
                  type="button"
                  onClick={() => setServidorParaApagar(null)}
                  disabled={isApagando}
                  className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ÁREA DE IMPRESSÃO (Formatada para o mural da escola / Sala dos Professores) */}
      <div className="hidden print:block font-sans p-4">
        <div className="border-b-2 border-neutral-900 pb-3 mb-4 text-center">
          <h1 className="text-xl font-black uppercase tracking-wide">
            Escola Municipal Deputado Renato Azeredo - EMDRA
          </h1>
          <h2 className="text-sm font-bold text-neutral-700 mt-1">
            Quadro de Distribuição dos Servidores por Turno de Trabalho
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Data de emissão: {hojeFormatado} • Total de Servidores: {totalGeralServidores}
          </p>
        </div>

        <div className="space-y-6">
          {LISTA_TURNOS.map((t) => {
            const grupo = turnosAgrupados[t.id];
            const servidores = grupo?.servidores || [];
            if (servidores.length === 0) return null;

            return (
              <div key={t.id} className="break-inside-avoid">
                <div className="bg-neutral-100 p-2 border-l-4 border-neutral-800 font-bold text-xs flex justify-between">
                  <span>{t.nome} ({t.horarioPrevisto})</span>
                  <span>{servidores.length} servidores</span>
                </div>

                <table className="w-full text-xs mt-2 border-collapse border border-neutral-300">
                  <thead>
                    <tr className="bg-neutral-50 text-left">
                      <th className="border border-neutral-300 p-1.5">BM</th>
                      <th className="border border-neutral-300 p-1.5">Nome do Servidor</th>
                      <th className="border border-neutral-300 p-1.5">Cargo / Disciplina</th>
                      <th className="border border-neutral-300 p-1.5">Lotação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {servidores.map((item) => (
                      <tr key={item.funcionario.id}>
                        <td className="border border-neutral-300 p-1.5 font-mono text-[11px]">
                          {item.funcionario.bm || "—"}
                        </td>
                        <td className="border border-neutral-300 p-1.5 font-semibold">
                          {item.funcionario.nome}
                        </td>
                        <td className="border border-neutral-300 p-1.5">
                          {item.funcionario.cargo || "Servidor"}
                        </td>
                        <td className="border border-neutral-300 p-1.5">
                          {item.funcionario.lotacao || "EMDRA"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
