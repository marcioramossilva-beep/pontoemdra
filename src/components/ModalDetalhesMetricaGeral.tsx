import React, { useState, useMemo } from "react";
import {
  X,
  Search,
  Users,
  AlertTriangle,
  Scale,
  TrendingDown,
  TrendingUp,
  User,
  ArrowRight,
  Printer,
  Download,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { AppState, Funcionario } from "../types";
import { formatMinutes } from "../utils/dateUtils";
import { calcularSaldoFuncionario } from "../utils/calculations";

export type TipoMetricaGeral = "ativos" | "alerta" | "saldo" | "debito" | "credito";

interface ModalDetalhesMetricaGeralProps {
  tipo: TipoMetricaGeral;
  onClose: () => void;
  state: AppState;
  rotuloPeriodo: string;
  onSelecionarServidor?: (funcionarioId: string) => void;
}

interface ServidorLinhaDetalhe {
  funcionario: Funcionario;
  saldoGeral: number;
  status: "em_dia" | "alerta" | "devedor" | "credito";
  totalAtrasos: number;
  totalAtestados: number;
  totalFaltas: number;
}

export const ModalDetalhesMetricaGeral: React.FC<ModalDetalhesMetricaGeralProps> = ({
  tipo,
  onClose,
  state,
  rotuloPeriodo,
  onSelecionarServidor,
}) => {
  const [busca, setBusca] = useState("");
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");

  // Processa os servidores ativos e calcula saldos e ocorrências
  const servidoresProcessados = useMemo<ServidorLinhaDetalhe[]>(() => {
    const ativos = state.funcionarios.filter((f) => f.ativo);

    return ativos.map((func) => {
      const saldo = calcularSaldoFuncionario(func.id, state);

      // Contabiliza registros válidos do servidor
      const regDoServidor = state.registros.filter(
        (r) => r.funcionarioId === func.id && !r.excluidoEm
      );

      const totalAtrasos = regDoServidor.filter((r) => r.tipo === "atraso").length;
      const totalAtestados = regDoServidor.filter((r) => r.tipo === "atestado").length;
      const totalFaltas = regDoServidor.filter((r) => r.tipo === "falta").length;

      let status: "em_dia" | "alerta" | "devedor" | "credito" = "em_dia";
      if (saldo < -180 || totalFaltas >= 3) {
        status = "alerta";
      } else if (saldo < 0) {
        status = "devedor";
      } else if (saldo > 0) {
        status = "credito";
      }

      return {
        funcionario: func,
        saldoGeral: saldo,
        status,
        totalAtrasos,
        totalAtestados,
        totalFaltas,
      };
    });
  }, [state]);

  // Filtra de acordo com o tipo do card clicado
  const servidoresDaMetrica = useMemo(() => {
    let list = [...servidoresProcessados];

    switch (tipo) {
      case "ativos":
        // Todos os servidores ativos
        break;
      case "alerta":
        // Servidores em alerta (débito > 3h ou saldo negativo acentuado ou faltas excessivas)
        list = list.filter((s) => s.status === "alerta" || s.saldoGeral < -120);
        list.sort((a, b) => a.saldoGeral - b.saldoGeral); // Mais negativos primeiro
        break;
      case "saldo":
        // Todos com saldo diferente de zero, ordenados por saldo absoluto
        list = list.filter((s) => s.saldoGeral !== 0);
        list.sort((a, b) => a.saldoGeral - b.saldoGeral);
        break;
      case "debito":
        // Apenas quem deve horas (saldo < 0)
        list = list.filter((s) => s.saldoGeral < 0);
        list.sort((a, b) => a.saldoGeral - b.saldoGeral); // Mais negativos primeiro
        break;
      case "credito":
        // Apenas quem tem crédito (saldo > 0)
        list = list.filter((s) => s.saldoGeral > 0);
        list.sort((a, b) => b.saldoGeral - a.saldoGeral); // Mais positivos primeiro
        break;
    }

    return list;
  }, [servidoresProcessados, tipo]);

  // Aplica filtros de texto e turno
  const servidoresFiltrados = useMemo(() => {
    return servidoresDaMetrica.filter((s) => {
      const passaTurno =
        filtroTurno === "todos" ||
        (s.funcionario.turno && s.funcionario.turno.toLowerCase().includes(filtroTurno.toLowerCase()));

      if (!passaTurno) return false;

      if (!busca.trim()) return true;
      const termo = busca.toLowerCase().trim();
      return (
        s.funcionario.nome.toLowerCase().includes(termo) ||
        (s.funcionario.bm && s.funcionario.bm.toLowerCase().includes(termo)) ||
        (s.funcionario.cargo && s.funcionario.cargo.toLowerCase().includes(termo)) ||
        (s.funcionario.disciplina && s.funcionario.disciplina.toLowerCase().includes(termo))
      );
    });
  }, [servidoresDaMetrica, busca, filtroTurno]);

  // Metadados do cabeçalho
  const infoMetrica = {
    ativos: {
      titulo: "Relação de Servidores Ativos",
      descricao: `Quadro funcional geral da EMDRA (${servidoresDaMetrica.length} servidores ativos)`,
      icone: Users,
      corBadge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
      corIcone: "bg-[#165131] text-white",
    },
    alerta: {
      titulo: "Servidores em Situação de Alerta",
      descricao: "Servidores com débito elevado (> 2h a 3h), faltas ou pendências que demandam atenção",
      icone: AlertTriangle,
      corBadge: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
      corIcone: "bg-[#b84a28] text-white",
    },
    saldo: {
      titulo: "Extrato do Saldo Líquido da Escola",
      descricao: `Balanço patrimonial de horas da EMDRA • Período: ${rotuloPeriodo}`,
      icone: Scale,
      corBadge: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
      corIcone: "bg-blue-700 text-white",
    },
    debito: {
      titulo: "Relação de Servidores com Saldo Devedor",
      descricao: "Servidores com débitos de jornada a compensar, ordenados do maior débito",
      icone: TrendingDown,
      corBadge: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
      corIcone: "bg-amber-600 text-white",
    },
    credito: {
      titulo: "Relação de Servidores com Saldo Positivo (Crédito)",
      descricao: "Servidores com crédito de banco de horas a favor da equipe, ordenados do maior saldo",
      icone: TrendingUp,
      corBadge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
      corIcone: "bg-emerald-600 text-white",
    },
  }[tipo];

  const IconePrincipal = infoMetrica.icone;

  // Totais agregados da lista
  const somaSaldoFiltrado = servidoresFiltrados.reduce((acc, cur) => acc + cur.saldoGeral, 0);

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div
      id="modal-detalhes-metrica-geral"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden animate-in zoom-in-95">
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-start justify-between gap-3 bg-neutral-50/50 dark:bg-[#252b21]/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl ${infoMetrica.corIcone} flex items-center justify-center shrink-0 shadow-xs`}>
              <IconePrincipal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 truncate">
                  {infoMetrica.titulo}
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${infoMetrica.corBadge}`}>
                  {servidoresDaMetrica.length} {servidoresDaMetrica.length === 1 ? "registro" : "registros"}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {infoMetrica.descricao}
              </p>
            </div>
          </div>

          <button
            id="btn-fechar-modal-metrica-geral"
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0 transition-colors"
            title="Fechar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="p-3 sm:p-4 border-b border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#1e221b] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar por nome, BM, cargo ou turno..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            />
            {busca && (
              <button
                onClick={() => setBusca("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filtroTurno}
              onChange={(e) => setFiltroTurno(e.target.value)}
              className="py-2 px-3 text-xs font-medium rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
            >
              <option value="todos">Todos os Turnos</option>
              <option value="manhã">Manhã</option>
              <option value="tarde">Tarde</option>
              <option value="noite">Noite</option>
              <option value="integral">Integral</option>
            </select>

            <button
              onClick={handleImprimir}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              title="Imprimir esta relação"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
          </div>
        </div>

        {/* Conteúdo Principal / Tabela */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {servidoresFiltrados.length === 0 ? (
            <div className="p-8 text-center text-neutral-400 dark:text-neutral-500">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-semibold">Nenhum servidor encontrado para os filtros selecionados.</p>
              <p className="text-xs mt-1 text-neutral-400">Tente ajustar a busca ou o turno.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-neutral-50 dark:bg-[#252b21] text-neutral-500 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800 font-semibold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Servidor</th>
                    <th className="py-2.5 px-3">Cargo / Turno</th>
                    <th className="py-2.5 px-3 text-center">Saldo de Horas</th>
                    <th className="py-2.5 px-3 text-center">Situação</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {servidoresFiltrados.map((item) => (
                    <tr
                      key={item.funcionario.id}
                      className="hover:bg-neutral-50/70 dark:hover:bg-[#262c22]/50 transition-colors"
                    >
                      {/* Servidor */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center font-bold text-[10px] text-neutral-700 dark:text-neutral-300 shrink-0">
                            {item.funcionario.nome.charAt(0)}
                          </div>
                          <div>
                            <span className="font-bold text-neutral-900 dark:text-neutral-100 block">
                              {item.funcionario.nome}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              BM: {item.funcionario.bm || "S/N"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Cargo / Turno */}
                      <td className="py-2.5 px-3">
                        <div className="text-neutral-700 dark:text-neutral-300 font-medium">
                          {item.funcionario.cargo || "Professor"}
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Turno: {item.funcionario.turno || "Manhã"}
                        </div>
                      </td>

                      {/* Saldo de Horas */}
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`font-mono font-bold text-xs px-2 py-0.5 rounded-md ${
                            item.saldoGeral > 0
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : item.saldoGeral < 0
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                          }`}
                        >
                          {item.saldoGeral > 0 ? `+${formatMinutes(item.saldoGeral)}` : formatMinutes(item.saldoGeral)}
                        </span>
                      </td>

                      {/* Situação */}
                      <td className="py-2.5 px-3 text-center">
                        {item.status === "alerta" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                            <AlertTriangle className="w-3 h-3" />
                            Alerta Crítico
                          </span>
                        ) : item.status === "devedor" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <Clock className="w-3 h-3" />
                            Débito a Compensar
                          </span>
                        ) : item.status === "credito" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Crédito Positivo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            Em Dia (Zero)
                          </span>
                        )}
                      </td>

                      {/* Ação */}
                      <td className="py-2.5 px-3 text-right">
                        {onSelecionarServidor && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelecionarServidor(item.funcionario.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f] hover:bg-[#165131] hover:text-white transition-colors cursor-pointer"
                            title="Abrir ficha e histórico deste servidor"
                          >
                            <span>Ficha</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rodapé com Totais e Fechar */}
        <div className="p-3 sm:p-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-[#252b21] flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="text-xs text-neutral-600 dark:text-neutral-300 font-medium flex items-center gap-3">
            <span>
              Total exibido: <strong>{servidoresFiltrados.length}</strong> de <strong>{servidoresDaMetrica.length}</strong>
            </span>
            <span>•</span>
            <span>
              Saldo consolidado do grupo:{" "}
              <strong
                className={
                  somaSaldoFiltrado >= 0
                    ? "text-[#2e7d32] dark:text-[#7ad48f]"
                    : "text-[#b84a28] dark:text-[#f0896e]"
                }
              >
                {somaSaldoFiltrado >= 0 ? `+${formatMinutes(somaSaldoFiltrado)}` : formatMinutes(somaSaldoFiltrado)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[38px] text-xs font-bold rounded-xl bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-700 cursor-pointer transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
