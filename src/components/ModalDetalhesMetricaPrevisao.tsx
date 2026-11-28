import React, { useState, useMemo } from "react";
import {
  X,
  Users,
  Stethoscope,
  AlertTriangle,
  UserCheck,
  Calendar,
  Clock,
  Search,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Edit3,
  UserPlus,
  ArrowRight,
  Sparkles,
  Printer,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { formatDateBR } from "../utils/dateUtils";
import {
  PrevisaoAusenciasFuturasResumo,
  ServidorAusenteFuturoResumo,
  PrevisaoRetornoServidor,
  DiaPrevisaoAusencia,
} from "../utils/previsaoAusenciasCalculations";
import { ProfessorAusenteDia } from "../utils/ausenciasDoDiaCalculations";

export type TipoMetricaDetalhe = "ausencias" | "professores" | "substituicoes" | "retornos";

interface ModalDetalhesMetricaPrevisaoProps {
  tipo: TipoMetricaDetalhe | null;
  onClose: () => void;
  previsao: PrevisaoAusenciasFuturasResumo;
  state: AppState;
  onNavegarParaDiaEspecifico?: (dataISO: string) => void;
  onSelecionarServidor?: (funcionarioId: string) => void;
  onAtualizarSubstituto?: (registroIds: string[], novoSubstituto: string) => Promise<boolean>;
  onAbrirModalSubstituto?: (
    servidorNome: string,
    dataBR: string,
    substitutoAtual?: string | null,
    registroId?: string | null
  ) => void;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
}

export const ModalDetalhesMetricaPrevisao: React.FC<ModalDetalhesMetricaPrevisaoProps> = ({
  tipo,
  onClose,
  previsao,
  state,
  onNavegarParaDiaEspecifico,
  onSelecionarServidor,
  onAtualizarSubstituto,
  onAbrirModalSubstituto,
  onShowToast,
}) => {
  const [busca, setBusca] = useState<string>("");
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");
  const [substitutoRapidoEmEdicao, setSubstitutoRapidoEmEdicao] = useState<{
    registroId: string;
    valor: string;
  } | null>(null);
  const [salvandoSubstituto, setSalvandoSubstituto] = useState<boolean>(false);

  if (!tipo) return null;

  // Lista de todos os servidores ativos para sugestão de substituto
  const servidoresSugestoes = useMemo(() => {
    return (state.funcionarios || [])
      .filter((f) => f.ativo)
      .map((f) => f.nome)
      .sort((a, b) => a.localeCompare(b));
  }, [state.funcionarios]);

  // Handler para salvar substituto rápido inline
  const handleSalvarSubstitutoRapido = async (registroId: string, nomeSubstituto: string) => {
    if (!onAtualizarSubstituto) {
      onShowToast("erro", "Função de atualização de substituto indisponível.");
      return;
    }
    setSalvandoSubstituto(true);
    try {
      const ok = await onAtualizarSubstituto([registroId], nomeSubstituto);
      if (ok) {
        onShowToast("sucesso", "Substituto atualizado com sucesso!");
        setSubstitutoRapidoEmEdicao(null);
      }
    } finally {
      setSalvandoSubstituto(false);
    }
  };

  // Coleta todas as ausências individuais (ocorrências) no período para a visão detalhada de "ausencias"
  const todasOcorrenciasAusencias = useMemo(() => {
    const lista: {
      dia: DiaPrevisaoAusencia;
      prof: ProfessorAusenteDia;
    }[] = [];

    previsao.diasComAusencias.forEach((dia) => {
      dia.professoresAusentes.forEach((prof) => {
        // Aplica filtro de busca
        if (busca.trim()) {
          const termo = busca.toLowerCase();
          const matchNome = prof.funcionario.nome.toLowerCase().includes(termo);
          const matchCargo = prof.funcionario.cargo.toLowerCase().includes(termo);
          const matchSubst = (prof.substituto || "").toLowerCase().includes(termo);
          const matchData = dia.dataBR.includes(termo);
          if (!matchNome && !matchCargo && !matchSubst && !matchData) return;
        }

        // Aplica filtro de turno
        if (filtroTurno !== "todos" && prof.turno.toLowerCase() !== filtroTurno.toLowerCase()) {
          return;
        }

        lista.push({ dia, prof });
      });
    });

    return lista;
  }, [previsao.diasComAusencias, busca, filtroTurno]);

  // Filtra professores afastados
  const professoresAfastadosFiltrados = useMemo(() => {
    return previsao.servidoresUnicosAusentes.filter((item) => {
      if (!busca.trim()) return true;
      const termo = busca.toLowerCase();
      return (
        item.funcionario.nome.toLowerCase().includes(termo) ||
        item.funcionario.cargo.toLowerCase().includes(termo) ||
        (item.funcionario.matricula || "").toLowerCase().includes(termo) ||
        item.substitutos.some((s) => s.toLowerCase().includes(termo))
      );
    });
  }, [previsao.servidoresUnicosAusentes, busca]);

  // Filtra substituições pendentes
  const substituicoesPendentesLista = useMemo(() => {
    const lista: {
      dia: DiaPrevisaoAusencia;
      prof: ProfessorAusenteDia;
    }[] = [];

    previsao.diasComAusencias.forEach((dia) => {
      dia.professoresAusentes.forEach((prof) => {
        // Apenas pendentes (sem substituto definido)
        if (!prof.substituto || prof.substituto.trim().length === 0) {
          if (busca.trim()) {
            const termo = busca.toLowerCase();
            const matchNome = prof.funcionario.nome.toLowerCase().includes(termo);
            const matchCargo = prof.funcionario.cargo.toLowerCase().includes(termo);
            const matchData = dia.dataBR.includes(termo);
            if (!matchNome && !matchCargo && !matchData) return;
          }

          if (filtroTurno !== "todos" && prof.turno.toLowerCase() !== filtroTurno.toLowerCase()) {
            return;
          }

          lista.push({ dia, prof });
        }
      });
    });

    return lista;
  }, [previsao.diasComAusencias, busca, filtroTurno]);

  // Filtra retornos
  const retornosFiltrados = useMemo(() => {
    return previsao.proximosRetornos.filter((item) => {
      if (!busca.trim()) return true;
      const termo = busca.toLowerCase();
      return (
        item.funcionario.nome.toLowerCase().includes(termo) ||
        item.funcionario.cargo.toLowerCase().includes(termo) ||
        item.dataRetornoPrevistaBR.includes(termo) ||
        item.tipoAusencia.toLowerCase().includes(termo)
      );
    });
  }, [previsao.proximosRetornos, busca]);

  // Detalhes do cabeçalho de acordo com o tipo
  const infoCabecalho = useMemo(() => {
    switch (tipo) {
      case "ausencias":
        return {
          titulo: `Ausências Previstas (${previsao.diasHorizonte} dias)`,
          subtitulo: `${previsao.totalAusenciasOcorrencias} dias-homem de ausência em ${previsao.totalDiasComAusencia} dias com turmas afetadas`,
          icone: Users,
          corIcone: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
          corBorda: "border-amber-200 dark:border-amber-900/40",
        };
      case "professores":
        return {
          titulo: "Professores e Servidores Afastados",
          subtitulo: `${previsao.totalServidoresDistintos} servidores com ausências previstas no período`,
          icone: Stethoscope,
          corIcone: "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
          corBorda: "border-blue-200 dark:border-blue-900/40",
        };
      case "substituicoes":
        return {
          titulo: "Substituições Pendentes de Cobertura",
          subtitulo: `${previsao.totalSubstituicoesPendentes} turmas/turnos que necessitam de professor substituto`,
          icone: AlertTriangle,
          corIcone: "bg-amber-500 text-white",
          corBorda: "border-amber-300 dark:border-amber-800",
        };
      case "retornos":
        return {
          titulo: "Próximos Retornos às Atividades",
          subtitulo: `${previsao.proximosRetornos.length} servidores retornando após término de atestado ou licença`,
          icone: UserCheck,
          corIcone: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
          corBorda: "border-emerald-200 dark:border-emerald-900/40",
        };
    }
  }, [tipo, previsao]);

  const IconeCabecalho = infoCabecalho.icone;

  return (
    <div
      id="modal-detalhes-metrica-previsao-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="modal-detalhes-metrica-previsao-content"
        className="bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800 w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] my-auto"
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-start justify-between gap-3 bg-neutral-50/50 dark:bg-neutral-900/30">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${infoCabecalho.corIcone}`}
            >
              <IconeCabecalho className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  {infoCabecalho.titulo}
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#165131] text-white">
                  EMDRA
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {infoCabecalho.subtitulo}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="btn-fechar-modal-detalhes-metrica"
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title="Fechar janela (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Filtros Internos do Modal */}
        <div className="px-4 sm:px-5 py-3 border-b border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#1e221b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              id="input-busca-modal-detalhes"
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Filtrar por professor, cargo, data..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-[#165131]"
            />
          </div>

          {(tipo === "ausencias" || tipo === "substituicoes") && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                Turno:
              </span>
              <select
                id="select-filtro-turno-modal"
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
          )}

          <div className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0 font-medium">
            Período: {formatDateBR(previsao.dataInicioPrevisaoISO)} a{" "}
            {formatDateBR(previsao.dataFimPrevisaoISO)}
          </div>
        </div>

        {/* Conteúdo Dinâmico com Rolagem Confortável */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* ======================================================== */}
          {/* 1. CASO: AUSÊNCIAS PREVISTAS                             */}
          {/* ======================================================== */}
          {tipo === "ausencias" && (
            <div className="space-y-4">
              {todasOcorrenciasAusencias.length === 0 ? (
                <div className="text-center py-10 text-neutral-500">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-sm text-neutral-700 dark:text-neutral-300">
                    Nenhuma ausência encontrada com os filtros atuais.
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Não há registros de faltas ou atestados projetados para este critério.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-neutral-500 dark:text-neutral-400 flex items-center justify-between">
                    <span>
                      Exibindo {todasOcorrenciasAusencias.length} registro(s) de ausência
                    </span>
                    <span>Classificado por data cronológica</span>
                  </div>

                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden">
                    {todasOcorrenciasAusencias.map(({ dia, prof }, idx) => {
                      const temSubstituto = prof.substituto && prof.substituto.trim().length > 0;
                      return (
                        <div
                          key={`${dia.dataISO}-${prof.funcionario.id}-${idx}`}
                          className="p-3.5 sm:p-4 bg-white dark:bg-[#1e221b] hover:bg-neutral-50/70 dark:hover:bg-[#252b21]/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-center shrink-0">
                              <span className="text-[10px] font-bold uppercase block text-neutral-400">
                                {dia.diaSemanaCurto}
                              </span>
                              <span className="text-xs font-black block">
                                {dia.dataBR.substring(0, 5)}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                  {prof.funcionario.nome}
                                </span>
                                <span className="text-[11px] px-2 py-0.2 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium">
                                  {prof.funcionario.cargo}
                                </span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                                  Turno: {prof.turno}
                                </span>
                                {dia.ehHoje && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-emerald-600 text-white">
                                    Hoje
                                  </span>
                                )}
                                {dia.ehAmanha && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-amber-500 text-white">
                                    Amanhã
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 mt-1 text-xs text-neutral-500 dark:text-neutral-400 flex-wrap">
                                <span>
                                  Motivo:{" "}
                                  <strong className="text-neutral-700 dark:text-neutral-300 font-semibold">
                                    {prof.motivoFormatado}
                                  </strong>
                                </span>
                                {prof.cid && (
                                  <span className="px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono text-neutral-600 dark:text-neutral-400">
                                    CID: {prof.cid}
                                  </span>
                                )}
                                <span>•</span>
                                <span>
                                  Dia: {dia.diaSemanaNome}, {dia.dataBR}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end md:self-center flex-wrap">
                            {temSubstituto ? (
                              <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                                <span>Substituto: {prof.substituto}</span>
                                {onAbrirModalSubstituto && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAbrirModalSubstituto(
                                        prof.funcionario.nome,
                                        dia.dataBR,
                                        prof.substituto,
                                        prof.registroPrincipal?.id
                                      )
                                    }
                                    className="ml-1 text-emerald-700 dark:text-emerald-400 hover:text-emerald-950 dark:hover:text-emerald-100 p-0.5"
                                    title="Alterar substituto"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onAbrirModalSubstituto) {
                                    onAbrirModalSubstituto(
                                      prof.funcionario.nome,
                                      dia.dataBR,
                                      null,
                                      prof.registroPrincipal?.id
                                    );
                                  }
                                }}
                                className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Designar Substituto</span>
                              </button>
                            )}

                            {onNavegarParaDiaEspecifico && (
                              <button
                                type="button"
                                onClick={() => {
                                  onNavegarParaDiaEspecifico(dia.dataISO);
                                  onClose();
                                }}
                                className="p-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs transition-colors"
                                title="Ver este dia no Painel Diário"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* 2. CASO: PROFESSORES AFASTADOS                           */}
          {/* ======================================================== */}
          {tipo === "professores" && (
            <div className="space-y-4">
              {professoresAfastadosFiltrados.length === 0 ? (
                <div className="text-center py-10 text-neutral-500">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-sm text-neutral-700 dark:text-neutral-300">
                    Nenhum servidor afastado no critério filtrado.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {professoresAfastadosFiltrados.map((item) => {
                    return (
                      <div
                        key={item.funcionario.id}
                        className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1e221b] shadow-2xs space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                {item.funcionario.nome}
                              </h4>
                              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                {item.funcionario.cargo} • Mat:{" "}
                                {item.funcionario.matricula || "Não inf."}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold shrink-0">
                              {item.totalDiasAusenteNoPeriodo}{" "}
                              {item.totalDiasAusenteNoPeriodo === 1 ? "dia" : "dias"}
                            </span>
                          </div>

                          <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-800/80 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                              <span>Período Ausente:</span>
                              <strong className="text-neutral-900 dark:text-neutral-200">
                                {formatDateBR(item.primeiroDiaAusente)} até{" "}
                                {formatDateBR(item.ultimoDiaAusente)}
                              </strong>
                            </div>

                            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                              <span>Retorno Previsto:</span>
                              <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                                {item.dataRetornoPrevista
                                  ? formatDateBR(item.dataRetornoPrevista)
                                  : "A definir"}
                              </strong>
                            </div>

                            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                              <span>Motivos:</span>
                              <span className="text-neutral-800 dark:text-neutral-300 font-medium">
                                {item.tiposAusencia.join(", ")}
                              </span>
                            </div>
                          </div>

                          {/* Situação de substitutos */}
                          <div className="text-xs">
                            <span className="font-semibold text-neutral-600 dark:text-neutral-400">
                              Situação da Substituição:
                            </span>
                            {item.temSubstituicaoPendente ? (
                              <div className="mt-1 flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-bold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Possui aulas/dias sem substituto designado</span>
                              </div>
                            ) : (
                              <div className="mt-1 flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  Substitutos definidos: {item.substitutos.join(", ") || "Sim"}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Ações para o Servidor */}
                        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 flex-wrap">
                          {onSelecionarServidor && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelecionarServidor(item.funcionario.id);
                                onClose();
                              }}
                              className="text-xs font-semibold text-[#165131] dark:text-[#7ad48f] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <span>Ver Ficha Funcional</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}

                          {onAbrirModalSubstituto && (
                            <button
                              type="button"
                              onClick={() => {
                                onAbrirModalSubstituto(
                                  item.funcionario.nome,
                                  formatDateBR(item.primeiroDiaAusente),
                                  item.substitutos[0] || null,
                                  null
                                );
                              }}
                              className="px-3 py-1 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Escalar Substituto</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* 3. CASO: SUBSTITUIÇÕES PENDENTES                         */}
          {/* ======================================================== */}
          {tipo === "substituicoes" && (
            <div className="space-y-4">
              {substituicoesPendentesLista.length === 0 ? (
                <div className="text-center py-10 text-neutral-500">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                  <h4 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    Excelente! Nenhuma substituição pendente.
                  </h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mt-1">
                    Todas as aulas e turnos dos professores afastados nos próximos{" "}
                    {previsao.diasHorizonte} dias já contam com professores substitutos escalados.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      Identificamos <strong>{substituicoesPendentesLista.length}</strong> turmas/turnos
                      sem cobertura. Você pode atribuir o substituto diretamente nesta tabela ou em
                      lote.
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden bg-white dark:bg-[#1e221b]">
                    {substituicoesPendentesLista.map(({ dia, prof }, idx) => {
                      const regId = prof.registroPrincipal?.id;
                      const emEdicaoRapida =
                        substitutoRapidoEmEdicao?.registroId === regId && regId;

                      return (
                        <div
                          key={`pendente-${dia.dataISO}-${prof.funcionario.id}-${idx}`}
                          className="p-3.5 sm:p-4 hover:bg-neutral-50/70 dark:hover:bg-[#252b21]/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="px-2.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-center shrink-0">
                              <span className="text-[10px] font-bold uppercase block text-amber-700 dark:text-amber-400">
                                {dia.diaSemanaCurto}
                              </span>
                              <span className="text-xs font-black block">
                                {dia.dataBR.substring(0, 5)}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                  {prof.funcionario.nome}
                                </span>
                                <span className="text-[11px] px-2 py-0.2 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium">
                                  {prof.funcionario.cargo}
                                </span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-md bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                                  Turno: {prof.turno}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                                <span>{dia.diaSemanaNome}, {dia.dataBR}</span>
                                <span>•</span>
                                <span>{prof.motivoFormatado}</span>
                              </div>
                            </div>
                          </div>

                          {/* Ação de Atribuição de Substituto */}
                          <div className="shrink-0 flex items-center gap-2">
                            {emEdicaoRapida ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <input
                                  type="text"
                                  list="datalist-substitutos-sugestoes"
                                  value={substitutoRapidoEmEdicao.valor}
                                  onChange={(e) =>
                                    setSubstitutoRapidoEmEdicao({
                                      registroId: regId!,
                                      valor: e.target.value,
                                    })
                                  }
                                  placeholder="Nome do substituto..."
                                  className="px-2.5 py-1 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 w-44 focus:ring-1 focus:ring-[#165131]"
                                  autoFocus
                                />
                                <datalist id="datalist-substitutos-sugestoes">
                                  {servidoresSugestoes.map((nome) => (
                                    <option key={nome} value={nome} />
                                  ))}
                                </datalist>

                                <button
                                  type="button"
                                  disabled={salvandoSubstituto}
                                  onClick={() =>
                                    handleSalvarSubstitutoRapido(
                                      regId!,
                                      substitutoRapidoEmEdicao.valor
                                    )
                                  }
                                  className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                                >
                                  {salvandoSubstituto ? "Salvando..." : "Salvar"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSubstitutoRapidoEmEdicao(null)}
                                  className="px-2 py-1 text-xs text-neutral-500 hover:text-neutral-700"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (regId) {
                                      setSubstitutoRapidoEmEdicao({
                                        registroId: regId,
                                        valor: "",
                                      });
                                    } else if (onAbrirModalSubstituto) {
                                      onAbrirModalSubstituto(
                                        prof.funcionario.nome,
                                        dia.dataBR,
                                        null,
                                        null
                                      );
                                    }
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#165131] hover:bg-[#124227] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>Definir Substituto</span>
                                </button>

                                {onNavegarParaDiaEspecifico && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onNavegarParaDiaEspecifico(dia.dataISO);
                                      onClose();
                                    }}
                                    className="p-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs transition-colors"
                                    title="Abrir este dia no Painel Diário"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* 4. CASO: PRÓXIMOS RETORNOS                               */}
          {/* ======================================================== */}
          {tipo === "retornos" && (
            <div className="space-y-4">
              {retornosFiltrados.length === 0 ? (
                <div className="text-center py-10 text-neutral-500">
                  <UserCheck className="w-10 h-10 text-neutral-400 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-sm text-neutral-700 dark:text-neutral-300">
                    Nenhum servidor com retorno previsto no período.
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Não há término de atestados ou licenças agendados para os próximos{" "}
                    {previsao.diasHorizonte} dias.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-neutral-500 dark:text-neutral-400 flex items-center justify-between">
                    <span>
                      {retornosFiltrados.length} servidor(es) com término de afastamento
                    </span>
                    <span>Classificado por data prevista de retorno</span>
                  </div>

                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden bg-white dark:bg-[#1e221b]">
                    {retornosFiltrados.map((item, idx) => {
                      const ehHojeRetorno = item.diasParaRetorno === 0;
                      const ehAmanhaRetorno = item.diasParaRetorno === 1;

                      return (
                        <div
                          key={`retorno-${item.funcionario.id}-${idx}`}
                          className="p-4 hover:bg-neutral-50/70 dark:hover:bg-[#252b21]/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-center shrink-0">
                              <span className="text-[10px] font-bold uppercase block text-emerald-600 dark:text-emerald-400">
                                Retorno
                              </span>
                              <span className="text-sm font-black block">
                                {item.dataRetornoPrevistaBR}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                  {item.funcionario.nome}
                                </span>
                                <span className="text-[11px] px-2 py-0.2 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium">
                                  {item.funcionario.cargo}
                                </span>
                                {ehHojeRetorno && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-emerald-600 text-white animate-pulse">
                                    Retorna Hoje!
                                  </span>
                                )}
                                {ehAmanhaRetorno && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-amber-500 text-white">
                                    Retorna Amanhã
                                  </span>
                                )}
                                {!ehHojeRetorno && !ehAmanhaRetorno && item.diasParaRetorno > 1 && (
                                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                                    em {item.diasParaRetorno} dias
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 mt-1 text-xs text-neutral-500 dark:text-neutral-400 flex-wrap">
                                <span>
                                  Último dia de afastamento:{" "}
                                  <strong className="text-neutral-700 dark:text-neutral-300">
                                    {formatDateBR(item.ultimoDiaAfastamentoISO)}
                                  </strong>
                                </span>
                                <span>•</span>
                                <span>
                                  Motivo: <strong>{item.tipoAusencia}</strong> ({item.diasAfastamentoTotal} dias corridos)
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                            {onSelecionarServidor && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelecionarServidor(item.funcionario.id);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 text-xs font-bold text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <span>Ficha do Servidor</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}

                            {onNavegarParaDiaEspecifico && (
                              <button
                                type="button"
                                onClick={() => {
                                  onNavegarParaDiaEspecifico(item.dataRetornoPrevistaISO);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-xl bg-[#165131] hover:bg-[#124227] text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span>Ver no Painel</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/30 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            Escola Municipal Deputado Renato Azeredo • Gestão de Afastamentos & Substituições
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 transition-colors ml-auto cursor-pointer"
          >
            Fechar Detalhes
          </button>
        </div>
      </div>
    </div>
  );
};
