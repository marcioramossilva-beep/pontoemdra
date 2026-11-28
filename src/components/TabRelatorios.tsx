import React, { useState, useMemo } from "react";
import {
  FileText,
  Calendar,
  CalendarDays,
  User,
  Users,
  Download,
  Printer,
  Copy,
  Check,
  Search,
  Filter,
  ArrowUpDown,
  Clock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Building2,
  FileSpreadsheet,
  Award,
  ChevronDown,
  ChevronUp,
  Briefcase,
  HelpCircle,
  Trash2,
  X,
} from "lucide-react";
import { AppState, Funcionario, Registro } from "../types";
import { formatMinutes, getCurrentMonthKey, formatDateBR } from "../utils/dateUtils";
import { encontrarRegistrosRelacionadosAtestado } from "../utils/calculations";
import {
  obterAnosDisponiveis,
  obterMesesDoAno,
  calcularRelatorioIndividualMensal,
  calcularRelatorioIndividualAnual,
  calcularRelatorioColetivoMensal,
  calcularRelatorioColetivoAnual,
  downloadCsv,
  gerarCsvIndividualMensal,
  gerarCsvIndividualAnual,
  gerarCsvColetivoMensal,
  gerarCsvColetivoAnual,
  gerarTextoIndividualMensal,
  gerarTextoIndividualAnual,
  gerarTextoColetivoMensal,
  gerarTextoColetivoAnual,
  exportarPdfIndividualMensal,
  exportarPdfIndividualAnual,
  exportarPdfColetivoMensal,
  exportarPdfColetivoAnual,
} from "../utils/relatoriosGenerators";

interface TabRelatoriosProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  servidorInicialId?: string;
  onExcluirRegistro?: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
}

type EscopoRelatorio = "individual" | "coletivo";
type PeriodicidadeRelatorio = "mensal" | "anual";
type OrdenacaoTabela = "nome_asc" | "faltas_desc" | "atrasos_desc" | "saldo_asc" | "saldo_desc";

export const TabRelatorios: React.FC<TabRelatoriosProps> = ({
  state,
  onShowToast,
  servidorInicialId,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
}) => {
  // 1. Modos Principais
  const [escopo, setEscopo] = useState<EscopoRelatorio>("individual");
  const [periodicidade, setPeriodicidade] = useState<PeriodicidadeRelatorio>("mensal");

  // Estado para exclusão com modal de confirmação no Espelho de Ponto Individual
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

  const handleAbrirExclusaoRegistro = (reg: Registro, funcionarioNome: string) => {
    const relacionados = encontrarRegistrosRelacionadosAtestado(reg, state.registros);
    const relatedIds = relacionados.map((r) => r.id);

    let tipoDescricao = "Ocorrência";
    if (reg.tipo === "falta") {
      if (reg.observacao?.toLowerCase().includes("tre") || reg.observacao?.toLowerCase().includes("eleitoral")) {
        tipoDescricao = "Folga / Convocação Eleitoral TRE";
      } else if (reg.abonada) {
        tipoDescricao = "Atestado Médico / Falta Abonada";
      } else if (reg.impactoBanco === false) {
        tipoDescricao = "Falta Assumida (Desconto em Folha)";
      } else {
        tipoDescricao = "Falta com Débito no Banco";
      }
    } else if (reg.tipo === "atraso") {
      tipoDescricao = `Atraso (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "saida_antecipada") {
      tipoDescricao = `Saída Antecipada (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "negociacao_credito") {
      tipoDescricao = "Compensação de Crédito";
    }

    setRegistroParaExcluir({
      registroId: reg.id,
      funcionarioNome,
      funcionarioId: reg.funcionarioId,
      dataBR: formatDateBR(reg.data),
      dataISO: reg.data,
      tipoDescricao,
      motivo: reg.observacao || "Sem observação",
      registrosRelacionadosIds: relatedIds,
      ehMultiDias: relatedIds.length > 1,
    });
    setApagarTodosDiasAtestado(relatedIds.length > 1);
  };

  const handleConfirmarExclusao = async () => {
    if (!registroParaExcluir) return;
    setIsDeleting(true);
    try {
      if (registroParaExcluir.ehMultiDias && apagarTodosDiasAtestado && onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote(registroParaExcluir.registrosRelacionadosIds);
      } else if (onExcluirRegistro) {
        await onExcluirRegistro(registroParaExcluir.registroId);
      } else if (onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote([registroParaExcluir.registroId]);
      }
      onShowToast(
        "sucesso",
        `Lançamento de ${registroParaExcluir.tipoDescricao} apagado com sucesso!`
      );
      setRegistroParaExcluir(null);
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao apagar o lançamento.");
    } finally {
      setIsDeleting(false);
    }
  };

  // 2. Parâmetros de Tempo
  const anosDisponiveis = useMemo(() => obterAnosDisponiveis(state), [state]);
  const [anoSelecionado, setAnoSelecionado] = useState<string>(() => anosDisponiveis[0] || "2026");

  const mesesDoAno = useMemo(() => obterMesesDoAno(anoSelecionado), [anoSelecionado]);
  const [mesSelecionado, setMesSelecionado] = useState<string>(() => {
    const cur = getCurrentMonthKey();
    return cur.startsWith(anoSelecionado) ? cur : `${anoSelecionado}-09`;
  });

  // 3. Servidor Selecionado (Individual)
  const servidoresAtivos = useMemo(
    () => state.funcionarios.filter((f) => f.ativo).sort((a, b) => a.nome.localeCompare(b.nome)),
    [state.funcionarios]
  );

  const [funcionarioId, setFuncionarioId] = useState<string>(() => {
    if (servidorInicialId && servidoresAtivos.some((f) => f.id === servidorInicialId)) {
      return servidorInicialId;
    }
    return servidoresAtivos[0]?.id || "";
  });

  const [buscaServidor, setBuscaServidor] = useState("");

  // 4. Filtros Coletivos
  const [filtroTurno, setFiltroTurno] = useState<string>("todos");
  const [apenasComOcorrencia, setApenasComOcorrencia] = useState<boolean>(false);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoTabela>("nome_asc");
  const [buscaTabelaColetiva, setBuscaTabelaColetiva] = useState("");

  // Estado de feedback de cópia
  const [copiado, setCopiado] = useState<boolean>(false);

  // Lista de servidores filtrados para o dropdown de busca individual
  const servidoresDropdown = useMemo(() => {
    if (!buscaServidor.trim()) return servidoresAtivos;
    const q = buscaServidor.toLowerCase();
    return servidoresAtivos.filter(
      (f) =>
        f.nome.toLowerCase().includes(q) ||
        (f.bm && f.bm.toLowerCase().includes(q)) ||
        (f.cargo && f.cargo.toLowerCase().includes(q)) ||
        (f.turno && f.turno.toLowerCase().includes(q))
    );
  }, [servidoresAtivos, buscaServidor]);

  const funcionarioAtual = useMemo(
    () => state.funcionarios.find((f) => f.id === funcionarioId) || servidoresAtivos[0],
    [state.funcionarios, funcionarioId, servidoresAtivos]
  );

  // ==========================================
  // DADOS CALCULADOS
  // ==========================================

  // Caso 1: Individual Mensal
  const relIndividualMensal = useMemo(() => {
    if (escopo !== "individual" || periodicidade !== "mensal" || !funcionarioAtual) return null;
    return calcularRelatorioIndividualMensal(state, funcionarioAtual.id, mesSelecionado);
  }, [escopo, periodicidade, funcionarioAtual, state, mesSelecionado]);

  // Caso 2: Individual Anual
  const relIndividualAnual = useMemo(() => {
    if (escopo !== "individual" || periodicidade !== "anual" || !funcionarioAtual) return null;
    return calcularRelatorioIndividualAnual(state, funcionarioAtual.id, anoSelecionado);
  }, [escopo, periodicidade, funcionarioAtual, state, anoSelecionado]);

  // Caso 3: Coletivo Mensal
  const relColetivoMensal = useMemo(() => {
    if (escopo !== "coletivo" || periodicidade !== "mensal") return null;
    return calcularRelatorioColetivoMensal(state, mesSelecionado, filtroTurno, apenasComOcorrencia);
  }, [escopo, periodicidade, state, mesSelecionado, filtroTurno, apenasComOcorrencia]);

  // Caso 4: Coletivo Anual
  const relColetivoAnual = useMemo(() => {
    if (escopo !== "coletivo" || periodicidade !== "anual") return null;
    return calcularRelatorioColetivoAnual(state, anoSelecionado, filtroTurno, apenasComOcorrencia);
  }, [escopo, periodicidade, state, anoSelecionado, filtroTurno, apenasComOcorrencia]);

  // Lista ordenada da tabela coletiva mensal
  const servidoresColetivoMensalOrdenados = useMemo(() => {
    if (!relColetivoMensal) return [];
    let list = [...relColetivoMensal.servidores];

    if (buscaTabelaColetiva.trim()) {
      const q = buscaTabelaColetiva.toLowerCase();
      list = list.filter(
        (s) =>
          s.funcionario.nome.toLowerCase().includes(q) ||
          (s.funcionario.bm && s.funcionario.bm.toLowerCase().includes(q)) ||
          (s.funcionario.cargo && s.funcionario.cargo.toLowerCase().includes(q)) ||
          (s.funcionario.turno && s.funcionario.turno.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (ordenacao === "nome_asc") return a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "faltas_desc") return b.totalAusencias - a.totalAusencias || a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "atrasos_desc") return b.atrasosMin - a.atrasosMin || a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "saldo_asc") return a.saldoMesMin - b.saldoMesMin;
      if (ordenacao === "saldo_desc") return b.saldoMesMin - a.saldoMesMin;
      return 0;
    });

    return list;
  }, [relColetivoMensal, buscaTabelaColetiva, ordenacao]);

  // Lista ordenada da tabela coletiva anual
  const servidoresColetivoAnualOrdenados = useMemo(() => {
    if (!relColetivoAnual) return [];
    let list = [...relColetivoAnual.servidores];

    if (buscaTabelaColetiva.trim()) {
      const q = buscaTabelaColetiva.toLowerCase();
      list = list.filter(
        (s) =>
          s.funcionario.nome.toLowerCase().includes(q) ||
          (s.funcionario.bm && s.funcionario.bm.toLowerCase().includes(q)) ||
          (s.funcionario.cargo && s.funcionario.cargo.toLowerCase().includes(q)) ||
          (s.funcionario.turno && s.funcionario.turno.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (ordenacao === "nome_asc") return a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "faltas_desc") return b.totalAusenciasAno - a.totalAusenciasAno || a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "atrasos_desc") return b.atrasosMinAno - a.atrasosMinAno || a.funcionario.nome.localeCompare(b.funcionario.nome);
      if (ordenacao === "saldo_asc") return a.saldoAnoMin - b.saldoAnoMin;
      if (ordenacao === "saldo_desc") return b.saldoAnoMin - a.saldoAnoMin;
      return 0;
    });

    return list;
  }, [relColetivoAnual, buscaTabelaColetiva, ordenacao]);

  // ==========================================
  // HANDLERS DE EXPORTAÇÃO
  // ==========================================

  const handleImprimir = () => {
    window.print();
  };

  const handleExportarPdf = () => {
    try {
      if (escopo === "individual" && periodicidade === "mensal" && relIndividualMensal) {
        exportarPdfIndividualMensal(relIndividualMensal);
      } else if (escopo === "individual" && periodicidade === "anual" && relIndividualAnual) {
        exportarPdfIndividualAnual(relIndividualAnual);
      } else if (escopo === "coletivo" && periodicidade === "mensal" && relColetivoMensal) {
        exportarPdfColetivoMensal(relColetivoMensal);
      } else if (escopo === "coletivo" && periodicidade === "anual" && relColetivoAnual) {
        exportarPdfColetivoAnual(relColetivoAnual);
      }
      onShowToast("sucesso", "Arquivo PDF gerado e baixado com sucesso!");
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Não foi possível gerar o arquivo PDF. Tente a opção Imprimir/Salvar PDF.");
    }
  };

  const handleExportarCsv = () => {
    try {
      if (escopo === "individual" && periodicidade === "mensal" && relIndividualMensal) {
        const csv = gerarCsvIndividualMensal(relIndividualMensal);
        downloadCsv(`relatorio_mensal_${relIndividualMensal.funcionario.nome.replace(/\s+/g, "_")}_${relIndividualMensal.monthKey}.csv`, csv);
      } else if (escopo === "individual" && periodicidade === "anual" && relIndividualAnual) {
        const csv = gerarCsvIndividualAnual(relIndividualAnual);
        downloadCsv(`relatorio_anual_${relIndividualAnual.funcionario.nome.replace(/\s+/g, "_")}_${relIndividualAnual.ano}.csv`, csv);
      } else if (escopo === "coletivo" && periodicidade === "mensal" && relColetivoMensal) {
        const csv = gerarCsvColetivoMensal(relColetivoMensal);
        downloadCsv(`relatorio_coletivo_emdra_${relColetivoMensal.monthKey}.csv`, csv);
      } else if (escopo === "coletivo" && periodicidade === "anual" && relColetivoAnual) {
        const csv = gerarCsvColetivoAnual(relColetivoAnual);
        downloadCsv(`relatorio_coletivo_anual_emdra_${relColetivoAnual.ano}.csv`, csv);
      }
      onShowToast("sucesso", "Planilha CSV exportada com sucesso (compatível com Excel)!");
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao exportar a planilha CSV.");
    }
  };

  const handleCopiarTexto = async () => {
    try {
      let texto = "";
      if (escopo === "individual" && periodicidade === "mensal" && relIndividualMensal) {
        texto = gerarTextoIndividualMensal(relIndividualMensal);
      } else if (escopo === "individual" && periodicidade === "anual" && relIndividualAnual) {
        texto = gerarTextoIndividualAnual(relIndividualAnual);
      } else if (escopo === "coletivo" && periodicidade === "mensal" && relColetivoMensal) {
        texto = gerarTextoColetivoMensal(relColetivoMensal);
      } else if (escopo === "coletivo" && periodicidade === "anual" && relColetivoAnual) {
        texto = gerarTextoColetivoAnual(relColetivoAnual);
      }

      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
      onShowToast("sucesso", "Resumo copiado para a área de transferência!");
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao copiar dados para a área de transferência.");
    }
  };

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto px-2 sm:px-4">
      {/* 1. CABEÇALHO DA ABA (Apenas em tela, oculto em print) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 sm:p-6 rounded-2xl border border-[#ccd8bf] dark:border-[#3b4437] shadow-xs no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] flex items-center justify-center shadow-xs">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold font-title text-[#242921] dark:text-[#eaece8]">
                  Geração de Relatórios
                </h1>
                <p className="text-xs sm:text-sm text-[#646d5f] dark:text-[#9aa494]">
                  Emissão de espelhos de frequência, balanços individuais e consolidados coletivos da escola
                </p>
              </div>
            </div>
          </div>

          {/* Badges de Identificação Institucional */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] border border-[#ccd8bf] dark:border-[#425232]">
              <Building2 className="w-3.5 h-3.5" />
              EMDRA • Ponto Oficial
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#f8f9f6] dark:bg-[#272d25] text-[#535d51] dark:text-[#a8b3a4] border border-[#e2e6dd] dark:border-[#3b4437]">
              Lei 9.504/97 (TRE Integrado)
            </span>
          </div>
        </div>

        {/* 2. SELETORES DE ESCOPO E PERIODICIDADE */}
        <div className="mt-5 pt-4 border-t border-[#e2e6dd] dark:border-[#333a2d] grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Nível 1: Escopo (Individual vs Coletivo) */}
          <div>
            <label className="block text-xs font-bold text-[#646d5f] dark:text-[#9aa494] mb-2 uppercase tracking-wider">
              1. Escopo do Relatório
            </label>
            <div className="grid grid-cols-2 gap-2 bg-[#f1f3ed] dark:bg-[#161814] p-1.5 rounded-xl border border-[#e2e6dd] dark:border-[#333a2d]">
              <button
                type="button"
                onClick={() => setEscopo("individual")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                  escopo === "individual"
                    ? "bg-white dark:bg-[#262c22] text-[#3d5028] dark:text-[#88b056] shadow-xs font-bold border border-[#ccd8bf] dark:border-[#444e3d]"
                    : "text-[#646d5f] dark:text-[#9aa494] hover:text-[#242921] dark:hover:text-[#eaece8]"
                }`}
              >
                <User className="w-4 h-4" />
                Individual (Por Servidor)
              </button>

              <button
                type="button"
                onClick={() => setEscopo("coletivo")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                  escopo === "coletivo"
                    ? "bg-white dark:bg-[#262c22] text-[#3d5028] dark:text-[#88b056] shadow-xs font-bold border border-[#ccd8bf] dark:border-[#444e3d]"
                    : "text-[#646d5f] dark:text-[#9aa494] hover:text-[#242921] dark:hover:text-[#eaece8]"
                }`}
              >
                <Users className="w-4 h-4" />
                Coletivo (Geral da Escola)
              </button>
            </div>
          </div>

          {/* Nível 2: Periodicidade (Mensal vs Anual) */}
          <div>
            <label className="block text-xs font-bold text-[#646d5f] dark:text-[#9aa494] mb-2 uppercase tracking-wider">
              2. Periodicidade
            </label>
            <div className="grid grid-cols-2 gap-2 bg-[#f1f3ed] dark:bg-[#161814] p-1.5 rounded-xl border border-[#e2e6dd] dark:border-[#333a2d]">
              <button
                type="button"
                onClick={() => setPeriodicidade("mensal")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                  periodicidade === "mensal"
                    ? "bg-white dark:bg-[#262c22] text-[#3d5028] dark:text-[#88b056] shadow-xs font-bold border border-[#ccd8bf] dark:border-[#444e3d]"
                    : "text-[#646d5f] dark:text-[#9aa494] hover:text-[#242921] dark:hover:text-[#eaece8]"
                }`}
              >
                <Calendar className="w-4 h-4" />
                Mensal (Mês a Mês)
              </button>

              <button
                type="button"
                onClick={() => setPeriodicidade("anual")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 ${
                  periodicidade === "anual"
                    ? "bg-white dark:bg-[#262c22] text-[#3d5028] dark:text-[#88b056] shadow-xs font-bold border border-[#ccd8bf] dark:border-[#444e3d]"
                    : "text-[#646d5f] dark:text-[#9aa494] hover:text-[#242921] dark:hover:text-[#eaece8]"
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                Anual (Exercício Completo)
              </button>
            </div>
          </div>
        </div>

        {/* 3. PARÂMETROS ESPECÍFICOS DO RELATÓRIO */}
        <div className="mt-4 pt-4 border-t border-[#e2e6dd] dark:border-[#333a2d] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {/* Seletor de Ano */}
          <div>
            <label className="block text-xs font-semibold text-[#646d5f] dark:text-[#9aa494] mb-1">
              Ano de Exercício:
            </label>
            <select
              value={anoSelecionado}
              onChange={(e) => {
                const novoAno = e.target.value;
                setAnoSelecionado(novoAno);
                setMesSelecionado(`${novoAno}-09`);
              }}
              className="w-full bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#242921] dark:text-[#eaece8] focus:outline-hidden focus:ring-2 focus:ring-[#3d5028]"
            >
              {anosDisponiveis.map((a) => (
                <option key={a} value={a}>
                  Ano {a}
                </option>
              ))}
            </select>
          </div>

          {/* Seletor de Mês (apenas se periódico for mensal) */}
          {periodicidade === "mensal" && (
            <div>
              <label className="block text-xs font-semibold text-[#646d5f] dark:text-[#9aa494] mb-1">
                Mês de Referência:
              </label>
              <select
                value={mesSelecionado}
                onChange={(e) => setMesSelecionado(e.target.value)}
                className="w-full bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#242921] dark:text-[#eaece8] focus:outline-hidden focus:ring-2 focus:ring-[#3d5028]"
              >
                {mesesDoAno.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Seletor de Servidor (se escopo for Individual) */}
          {escopo === "individual" && (
            <div className={periodicidade === "anual" ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-[#646d5f] dark:text-[#9aa494] mb-1">
                Servidor(a) para o Relatório:
              </label>
              <select
                value={funcionarioId}
                onChange={(e) => setFuncionarioId(e.target.value)}
                className="w-full bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#242921] dark:text-[#eaece8] focus:outline-hidden focus:ring-2 focus:ring-[#3d5028]"
              >
                {servidoresDropdown.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome} {f.bm ? `(BM: ${f.bm})` : ""} {f.turno ? `• ${f.turno}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Filtro de Turno (se escopo for Coletivo) */}
          {escopo === "coletivo" && (
            <div>
              <label className="block text-xs font-semibold text-[#646d5f] dark:text-[#9aa494] mb-1">
                Filtrar por Turno:
              </label>
              <select
                value={filtroTurno}
                onChange={(e) => setFiltroTurno(e.target.value)}
                className="w-full bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#242921] dark:text-[#eaece8] focus:outline-hidden focus:ring-2 focus:ring-[#3d5028]"
              >
                <option value="todos">Todos os Turnos da Escola</option>
                <option value="manhã">Manhã</option>
                <option value="tarde">Tarde</option>
                <option value="noite">Noite</option>
                <option value="integral">Integral</option>
                <option value="extensão">Extensão</option>
              </select>
            </div>
          )}

          {/* Opção Adicional Coletiva */}
          {escopo === "coletivo" && (
            <div className="flex items-center gap-2 sm:col-span-2 md:col-span-3 pt-2">
              <label className="flex items-center gap-2 text-xs font-medium text-[#646d5f] dark:text-[#9aa494] cursor-pointer">
                <input
                  type="checkbox"
                  checked={apenasComOcorrencia}
                  onChange={(e) => setApenasComOcorrencia(e.target.checked)}
                  className="rounded border-[#ccd8bf] text-[#3d5028] focus:ring-[#3d5028]"
                />
                Exibir apenas servidores com ocorrências/apontamentos no período selecionado
              </label>
            </div>
          )}
        </div>

        {/* 4. BARRA DE BOTÕES DE AÇÃO (EXPORTAÇÃO) */}
        <div className="mt-5 pt-4 border-t border-[#e2e6dd] dark:border-[#333a2d] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#646d5f] dark:text-[#9aa494] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#3d5028] dark:bg-[#88b056]"></span>
            <span>
              Relatório Pronto:{" "}
              <strong>
                {escopo === "individual" ? "Individual" : "Coletivo"} (
                {periodicidade === "mensal" ? mesSelecionado : anoSelecionado})
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Imprimir / PDF do Navegador */}
            <button
              type="button"
              onClick={handleImprimir}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#3d5028] hover:bg-[#2f3e1f] text-white shadow-xs transition-colors cursor-pointer"
              title="Abre a caixa de diálogo de impressão do navegador ou permite salvar em PDF A4 oficial"
            >
              <Printer className="w-4 h-4" />
              Imprimir / Salvar PDF
            </button>

            {/* Baixar Arquivo PDF */}
            <button
              type="button"
              onClick={handleExportarPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#f1f3ed] dark:bg-[#272d23] hover:bg-[#e2e6dd] dark:hover:bg-[#333a2d] text-[#3d5028] dark:text-[#88b056] border border-[#ccd8bf] dark:border-[#444e3d] transition-colors cursor-pointer"
              title="Gera e faz o download direto do documento PDF"
            >
              <Download className="w-4 h-4" />
              Baixar .PDF
            </button>

            {/* Exportar Planilha CSV */}
            <button
              type="button"
              onClick={handleExportarCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#f1f3ed] dark:bg-[#272d23] hover:bg-[#e2e6dd] dark:hover:bg-[#333a2d] text-[#242921] dark:text-[#eaece8] border border-[#e2e6dd] dark:border-[#333a2d] transition-colors cursor-pointer"
              title="Exporta dados tabulares em arquivo CSV para Excel / LibreOffice"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar CSV
            </button>

            {/* Copiar Resumo em Texto */}
            <button
              type="button"
              onClick={handleCopiarTexto}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#f1f3ed] dark:bg-[#272d23] hover:bg-[#e2e6dd] dark:hover:bg-[#333a2d] text-[#646d5f] dark:text-[#9aa494] border border-[#e2e6dd] dark:border-[#333a2d] transition-colors cursor-pointer"
              title="Copia o resumo formatado para o WhatsApp, Teams ou memorando"
            >
              {copiado ? <Check className="w-4 h-4 text-[#1d6e2e]" /> : <Copy className="w-4 h-4" />}
              {copiado ? "Copiado!" : "Copiar Texto"}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          DOCUMENTO OFICIAL DE RELATÓRIO (RENDERIZADO NA TELA E NO PRINT)
          ======================================================== */}
      <div
        id="relatorio-oficial-container"
        className="bg-white dark:bg-[#1e221b] p-4 sm:p-8 rounded-2xl border border-[#ccd8bf] dark:border-[#3b4437] shadow-sm print:border-none print:shadow-none print:p-0 print:m-0"
      >
        {/* CABEÇALHO OFICIAL INSTITUCIONAL (EMDRA) */}
        <div className="border-b-2 border-[#3d5028] dark:border-[#88b056] pb-4 mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#242921] dark:text-[#eaece8] uppercase tracking-wide">
                Escola Municipal Deputado Renato Azeredo — EMDRA
              </h2>
              <p className="text-xs text-[#646d5f] dark:text-[#9aa494] font-medium">
                Secretaria Municipal de Educação • Belo Horizonte / MG • Sistema Oficial de Frequência e Banco de Horas
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-[#646d5f] dark:text-[#9aa494]">
              <p className="font-semibold text-[#242921] dark:text-[#eaece8]">
                {escopo === "individual"
                  ? periodicidade === "mensal"
                    ? "ESPELHO DE PONTO INDIVIDUAL (MENSAL)"
                    : "BALANÇO INDIVIDUAL CONSOLIDADO (ANUAL)"
                  : periodicidade === "mensal"
                  ? "RELATÓRIO COLETIVO MENSAL DA ESCOLA"
                  : "RELATÓRIO COLETIVO ANUAL DA ESCOLA"}
              </p>
              <p>Emitido em: {new Date().toLocaleDateString("pt-BR")} às {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          </div>
        </div>

        {/* ========================================================
            CASO 1: RELATÓRIO INDIVIDUAL MENSAL
            ======================================================== */}
        {escopo === "individual" && periodicidade === "mensal" && relIndividualMensal && (
          <div className="space-y-6">
            {/* Cartão de Identificação do Servidor */}
            <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-4 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs sm:text-sm">
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Servidor(a)
                </span>
                <span className="font-bold text-[#242921] dark:text-[#eaece8] text-sm sm:text-base">
                  {relIndividualMensal.funcionario.nome}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Boletim de Matrícula (BM)
                </span>
                <span className="font-mono font-medium text-[#242921] dark:text-[#eaece8]">
                  {relIndividualMensal.funcionario.bm || "Não informado"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Cargo / Turno
                </span>
                <span className="text-[#242921] dark:text-[#eaece8]">
                  {relIndividualMensal.funcionario.cargo || "—"} • {relIndividualMensal.funcionario.turno || "—"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Mês de Referência
                </span>
                <span className="font-bold text-[#3d5028] dark:text-[#88b056]">
                  {relIndividualMensal.rotuloMes}
                </span>
              </div>
            </div>

            {/* KPI Cards de Resumo Mensal */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {/* Faltas Débito */}
              <div className="bg-[#fdeee9] dark:bg-[#381c16] p-3 rounded-xl border border-[#f7cbbe] dark:border-[#5b2a1f]">
                <span className="block text-[10px] font-bold text-[#b83d1c] dark:text-[#f0896e] uppercase">
                  Faltas c/ Débito
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#b83d1c] dark:text-[#f0896e]">
                  {relIndividualMensal.totalFaltasDebito}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Gera desconto</span>
              </div>

              {/* Atestados */}
              <div className="bg-[#edf3e4] dark:bg-[#29341e] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#425232]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase">
                  Atestados Médicos
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relIndividualMensal.totalFaltasAtestado}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Falta abonada</span>
              </div>

              {/* TRE - Ausência Justificada */}
              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase flex items-center gap-1">
                  🗳️ Ausência TRE
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relIndividualMensal.totalFaltasTre}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Lei Eleitoral</span>
              </div>

              {/* Atrasos */}
              <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Atrasos / Saídas
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {relIndividualMensal.totalAtrasosMin + relIndividualMensal.totalSaidasMin}m
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">
                  {relIndividualMensal.totalAtrasosQtd + relIndividualMensal.totalSaidasQtd} ocorrências
                </span>
              </div>

              {/* Saldo Líquido do Mês */}
              <div
                className={`p-3 rounded-xl border ${
                  relIndividualMensal.saldoMesMin > 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : relIndividualMensal.saldoMesMin < 0
                    ? "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                    : "bg-[#eef1ed] dark:bg-[#272d25] border-[#d4ded3] dark:border-[#3b4437]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo do Mês
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relIndividualMensal.saldoMesMin > 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : relIndividualMensal.saldoMesMin < 0
                      ? "text-[#b83d1c] dark:text-[#f0896e]"
                      : "text-[#535d51] dark:text-[#a8b3a4]"
                  }`}
                >
                  {formatMinutes(relIndividualMensal.saldoMesMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Líquido mensal</span>
              </div>

              {/* Saldo Acumulado */}
              <div
                className={`p-3 rounded-xl border ${
                  relIndividualMensal.saldoAcumuladoMin > 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : relIndividualMensal.saldoAcumuladoMin < 0
                    ? "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                    : "bg-[#eef1ed] dark:bg-[#272d25] border-[#d4ded3] dark:border-[#3b4437]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Acumulado
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relIndividualMensal.saldoAcumuladoMin > 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : relIndividualMensal.saldoAcumuladoMin < 0
                      ? "text-[#b83d1c] dark:text-[#f0896e]"
                      : "text-[#535d51] dark:text-[#a8b3a4]"
                  }`}
                >
                  {formatMinutes(relIndividualMensal.saldoAcumuladoMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Posição geral</span>
              </div>
            </div>

            {/* Tabela Cronológica dos Registros */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#242921] dark:text-[#eaece8] flex items-center justify-between">
                <span>Discriminação Cronológica dos Registros do Mês</span>
                <span className="text-xs font-normal text-[#646d5f] dark:text-[#9aa494]">
                  Total: {relIndividualMensal.registros.length} apontamento(s)
                </span>
              </h3>

              {relIndividualMensal.registros.length === 0 ? (
                <div className="p-8 text-center bg-[#f8f9f6] dark:bg-[#262c22] rounded-xl border border-[#ccd8bf] dark:border-[#444e3d] text-xs sm:text-sm text-[#646d5f] dark:text-[#9aa494]">
                  <CheckCircle2 className="w-8 h-8 text-[#1d6e2e] dark:text-[#7ad48f] mx-auto mb-2" />
                  <p className="font-semibold text-[#242921] dark:text-[#eaece8]">Frequência 100% Regular!</p>
                  <p>Nenhuma ocorrência, atraso ou falta registrada para este(a) servidor(a) em {relIndividualMensal.rotuloMes}.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#ccd8bf] dark:border-[#3b4437] rounded-xl">
                  <table className="w-full text-left text-xs text-[#242921] dark:text-[#eaece8]">
                    <thead className="bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] font-bold border-b border-[#ccd8bf] dark:border-[#3b4437]">
                      <tr>
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Tipo de Ocorrência</th>
                        <th className="py-2.5 px-3">Duração</th>
                        <th className="py-2.5 px-3">Efeito no Banco</th>
                        <th className="py-2.5 px-3">Substituto Designado</th>
                        <th className="py-2.5 px-3">Observações / Justificativas</th>
                        <th className="py-2.5 px-3 text-right no-print">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e6dd] dark:divide-[#333a2d]">
                      {relIndividualMensal.registros.map((item, idx) => (
                        <tr
                          key={item.registro.id || idx}
                          className="hover:bg-[#f8f9f6] dark:hover:bg-[#262c22] transition-colors"
                        >
                          <td className="py-2 px-3 whitespace-nowrap font-medium">
                            <span className="font-mono">{item.dataBR}</span>
                            <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">{item.diaSemana}</span>
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                item.categoriaFalta === "tre"
                                  ? "bg-[#edf3e4] text-[#3d5028] dark:bg-[#29341e] dark:text-[#88b056]"
                                  : item.categoriaFalta === "atestado"
                                  ? "bg-[#edf3e4] text-[#3d5028] dark:bg-[#29341e] dark:text-[#88b056]"
                                  : item.categoriaFalta === "debito"
                                  ? "bg-[#fdeee9] text-[#b83d1c] dark:bg-[#381c16] dark:text-[#f0896e]"
                                  : item.categoriaFalta === "assumida"
                                  ? "bg-[#f8f9f6] text-[#646d5f] dark:bg-[#272d25] dark:text-[#a8b3a4]"
                                  : "bg-[#f1f3ed] text-[#535d51] dark:bg-[#272d25] dark:text-[#a8b3a4]"
                              }`}
                            >
                              {item.tipoLabel}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                            {item.tempoFormatado}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`font-mono font-bold text-xs ${
                                item.efeitoMinutos > 0
                                  ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                                  : item.efeitoMinutos < 0
                                  ? "text-[#b83d1c] dark:text-[#f0896e]"
                                  : "text-[#646d5f] dark:text-[#9aa494]"
                              }`}
                            >
                              {item.efeitoMinutos > 0 ? `+${item.efeitoMinutos} min` : `${item.efeitoMinutos} min`}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-[#646d5f] dark:text-[#9aa494]">
                            {item.substituto ? (
                              <span className="font-medium text-[#242921] dark:text-[#eaece8]">
                                {item.substituto}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2 px-3 text-xs text-[#242921] dark:text-[#eaece8] max-w-xs">
                            {item.observacao}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap no-print">
                            {onExcluirRegistro && (
                              <button
                                type="button"
                                onClick={() => handleAbrirExclusaoRegistro(item.registro, relIndividualMensal.funcionario.nome)}
                                className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Apagar este lançamento de falta ou atestado"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

            {/* Nota de Ausência Eleitoral TRE se houver */}
            {relIndividualMensal.totalFaltasTre > 0 && (
              <div className="p-3 bg-[#edf3e4] dark:bg-[#29341e] rounded-xl border border-[#ccd8bf] dark:border-[#425232] text-xs text-[#3d5028] dark:text-[#88b056] space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <span>🗳️ Nota de Amparo Legal - Ausência Justificada TRE:</span>
                </p>
                <p>
                  As ausências por convocação da Justiça Eleitoral / TRE foram abonadas em cumprimento ao art. 98 da Lei Federal nº 9.504/1997, gerando dispensa remunerada do serviço pelo dobro dos dias de convocação, sem desconto em vencimento ou impacto negativo no saldo do banco de horas.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            CASO 2: RELATÓRIO INDIVIDUAL ANUAL
            ======================================================== */}
        {escopo === "individual" && periodicidade === "anual" && relIndividualAnual && (
          <div className="space-y-6">
            {/* Cartão do Servidor */}
            <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-4 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs sm:text-sm">
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Servidor(a)
                </span>
                <span className="font-bold text-[#242921] dark:text-[#eaece8] text-sm sm:text-base">
                  {relIndividualAnual.funcionario.nome}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Boletim de Matrícula (BM)
                </span>
                <span className="font-mono font-medium text-[#242921] dark:text-[#eaece8]">
                  {relIndividualAnual.funcionario.bm || "Não informado"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Cargo / Turno
                </span>
                <span className="text-[#242921] dark:text-[#eaece8]">
                  {relIndividualAnual.funcionario.cargo || "—"} • {relIndividualAnual.funcionario.turno || "—"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Exercício Anual
                </span>
                <span className="font-bold text-[#3d5028] dark:text-[#88b056]">
                  Ano {relIndividualAnual.ano}
                </span>
              </div>
            </div>

            {/* KPI Cards de Resumo Anual */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              <div className="bg-[#fdeee9] dark:bg-[#381c16] p-3 rounded-xl border border-[#f7cbbe] dark:border-[#5b2a1f]">
                <span className="block text-[10px] font-bold text-[#b83d1c] dark:text-[#f0896e] uppercase">
                  Faltas Débito Ano
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#b83d1c] dark:text-[#f0896e]">
                  {relIndividualAnual.totalFaltasDebitoAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Com débito</span>
              </div>

              <div className="bg-[#edf3e4] dark:bg-[#29341e] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#425232]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase">
                  Atestados Ano
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relIndividualAnual.totalFaltasAtestadoAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Atestados médicos</span>
              </div>

              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase flex items-center gap-1">
                  🗳️ Ausências TRE
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relIndividualAnual.totalFaltasTreAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Justiça Eleitoral</span>
              </div>

              <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Atrasos Totais Ano
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {relIndividualAnual.totalAtrasosMinAno}m
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">
                  {relIndividualAnual.totalAtrasosQtdAno} ocorrências
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  relIndividualAnual.saldoAnoMin > 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : relIndividualAnual.saldoAnoMin < 0
                    ? "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                    : "bg-[#eef1ed] dark:bg-[#272d25] border-[#d4ded3] dark:border-[#3b4437]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo do Ano
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relIndividualAnual.saldoAnoMin > 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : relIndividualAnual.saldoAnoMin < 0
                      ? "text-[#b83d1c] dark:text-[#f0896e]"
                      : "text-[#535d51] dark:text-[#a8b3a4]"
                  }`}
                >
                  {formatMinutes(relIndividualAnual.saldoAnoMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Balanço {relIndividualAnual.ano}</span>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  relIndividualAnual.saldoAcumuladoGeralMin > 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : relIndividualAnual.saldoAcumuladoGeralMin < 0
                    ? "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                    : "bg-[#eef1ed] dark:bg-[#272d25] border-[#d4ded3] dark:border-[#3b4437]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Acumulado
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relIndividualAnual.saldoAcumuladoGeralMin > 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : relIndividualAnual.saldoAcumuladoGeralMin < 0
                      ? "text-[#b83d1c] dark:text-[#f0896e]"
                      : "text-[#535d51] dark:text-[#a8b3a4]"
                  }`}
                >
                  {formatMinutes(relIndividualAnual.saldoAcumuladoGeralMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Posição acumulada</span>
              </div>
            </div>

            {/* Tabela Mês a Mês do Ano */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#242921] dark:text-[#eaece8]">
                Demonstrativo Mês a Mês ({relIndividualAnual.ano})
              </h3>
              <div className="overflow-x-auto border border-[#ccd8bf] dark:border-[#3b4437] rounded-xl">
                <table className="w-full text-left text-xs text-[#242921] dark:text-[#eaece8]">
                  <thead className="bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] font-bold border-b border-[#ccd8bf] dark:border-[#3b4437]">
                    <tr>
                      <th className="py-2.5 px-3">Mês</th>
                      <th className="py-2.5 px-3 text-center">Faltas Débito</th>
                      <th className="py-2.5 px-3 text-center">Atestados</th>
                      <th className="py-2.5 px-3 text-center">Faltas TRE</th>
                      <th className="py-2.5 px-3 text-center">Atrasos (min)</th>
                      <th className="py-2.5 px-3 text-center">Créditos</th>
                      <th className="py-2.5 px-3 text-right">Saldo do Mês</th>
                      <th className="py-2.5 px-3 text-right">Saldo Acumulado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e6dd] dark:divide-[#333a2d]">
                    {relIndividualAnual.meses.map((m) => (
                      <tr
                        key={m.monthKey}
                        className={`hover:bg-[#f8f9f6] dark:hover:bg-[#262c22] transition-colors ${
                          !m.temMovimentacao ? "opacity-75" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 font-semibold">
                          {m.rotuloMes}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {m.faltasDebito > 0 ? (
                            <span className="text-[#b83d1c] dark:text-[#f0896e] font-bold">
                              {m.faltasDebito}
                            </span>
                          ) : (
                            <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {m.faltasAtestado > 0 ? (
                            <span className="text-[#3d5028] dark:text-[#88b056] font-bold">
                              {m.faltasAtestado}
                            </span>
                          ) : (
                            <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {m.faltasTre > 0 ? (
                            <span className="text-[#3d5028] dark:text-[#88b056] font-bold">
                              {m.faltasTre}
                            </span>
                          ) : (
                            <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {m.atrasosMin > 0 ? `${m.atrasosMin} min` : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[#1d6e2e] dark:text-[#7ad48f]">
                          {m.creditosMin > 0 ? `+${m.creditosMin} min` : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              m.saldoMesMin > 0
                                ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                                : m.saldoMesMin < 0
                                ? "text-[#b83d1c] dark:text-[#f0896e]"
                                : "text-[#646d5f] dark:text-[#9aa494]"
                            }
                          >
                            {formatMinutes(m.saldoMesMin)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              m.saldoAcumuladoAteMes > 0
                                ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                                : m.saldoAcumuladoAteMes < 0
                                ? "text-[#b83d1c] dark:text-[#f0896e]"
                                : "text-[#646d5f] dark:text-[#9aa494]"
                            }
                          >
                            {formatMinutes(m.saldoAcumuladoAteMes)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#edf3e4] dark:bg-[#29341e] font-bold border-t-2 border-[#ccd8bf] dark:border-[#3b4437]">
                    <tr>
                      <td className="py-3 px-3">TOTAIS DO ANO</td>
                      <td className="py-3 px-3 text-center font-mono text-[#b83d1c] dark:text-[#f0896e]">
                        {relIndividualAnual.totalFaltasDebitoAno}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[#3d5028] dark:text-[#88b056]">
                        {relIndividualAnual.totalFaltasAtestadoAno}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[#3d5028] dark:text-[#88b056]">
                        {relIndividualAnual.totalFaltasTreAno}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        {relIndividualAnual.totalAtrasosMinAno} min
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[#1d6e2e] dark:text-[#7ad48f]">
                        +{relIndividualAnual.totalCreditosAnoMin} min
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#3d5028] dark:text-[#88b056]">
                        {formatMinutes(relIndividualAnual.saldoAnoMin)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {formatMinutes(relIndividualAnual.saldoAcumuladoGeralMin)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            CASO 3: RELATÓRIO COLETIVO MENSAL
            ======================================================== */}
        {escopo === "coletivo" && periodicidade === "mensal" && relColetivoMensal && (
          <div className="space-y-6">
            {/* Cabeçalho do Painel Coletivo Mensal */}
            <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-4 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Mês de Referência da Escola
                </span>
                <span className="font-bold text-[#3d5028] dark:text-[#88b056] text-base">
                  {relColetivoMensal.rotuloMes}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                    Total Servidores
                  </span>
                  <span className="font-bold text-[#242921] dark:text-[#eaece8]">
                    {relColetivoMensal.totalServidores} ativos
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                    Com Ocorrências
                  </span>
                  <span className="font-bold text-[#b83d1c] dark:text-[#f0896e]">
                    {relColetivoMensal.servidoresComOcorrencia} servidores
                  </span>
                </div>
              </div>
            </div>

            {/* KPI Cards da Escola no Mês */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              <div className="bg-[#fdeee9] dark:bg-[#381c16] p-3 rounded-xl border border-[#f7cbbe] dark:border-[#5b2a1f]">
                <span className="block text-[10px] font-bold text-[#b83d1c] dark:text-[#f0896e] uppercase">
                  Faltas Débito Escola
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#b83d1c] dark:text-[#f0896e]">
                  {relColetivoMensal.escolaFaltasDebito}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Com débito</span>
              </div>

              <div className="bg-[#edf3e4] dark:bg-[#29341e] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#425232]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase">
                  Atestados Médicos
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relColetivoMensal.escolaFaltasAtestado}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Faltas abonadas</span>
              </div>

              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase flex items-center gap-1">
                  🗳️ Ausências TRE
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relColetivoMensal.escolaFaltasTre}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Folgas Eleitorais</span>
              </div>

              <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Atrasos da Escola
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {relColetivoMensal.escolaAtrasosMin}m
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">
                  {relColetivoMensal.escolaAtrasosQtd} ocorrências
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  relColetivoMensal.escolaSaldoMesLiquidoMin >= 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Líquido Mês
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relColetivoMensal.escolaSaldoMesLiquidoMin >= 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : "text-[#b83d1c] dark:text-[#f0896e]"
                  }`}
                >
                  {formatMinutes(relColetivoMensal.escolaSaldoMesLiquidoMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Balanço coletivo</span>
              </div>

              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Acumulado
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {formatMinutes(relColetivoMensal.escolaSaldoAcumuladoLiquidoMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Geral da escola</span>
              </div>
            </div>

            {/* Filtros da Tabela Coletiva (Apenas tela) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 no-print">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#646d5f]" />
                <input
                  type="text"
                  placeholder="Pesquisar por nome, BM, cargo ou turno..."
                  value={buscaTabelaColetiva}
                  onChange={(e) => setBuscaTabelaColetiva(e.target.value)}
                  className="w-full bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#242921] dark:text-[#eaece8]"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#646d5f] dark:text-[#9aa494]">Ordenar:</span>
                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as OrdenacaoTabela)}
                  className="bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl px-2 py-1.5 text-xs text-[#242921] dark:text-[#eaece8]"
                >
                  <option value="nome_asc">Nome (A-Z)</option>
                  <option value="faltas_desc">Mais Ausências / Faltas</option>
                  <option value="atrasos_desc">Mais Minutos de Atraso</option>
                  <option value="saldo_asc">Maior Saldo Devedor</option>
                  <option value="saldo_desc">Maior Saldo Credor</option>
                </select>
              </div>
            </div>

            {/* Tabela Coletiva Mensal */}
            <div className="overflow-x-auto border border-[#ccd8bf] dark:border-[#3b4437] rounded-xl">
              <table className="w-full text-left text-xs text-[#242921] dark:text-[#eaece8]">
                <thead className="bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] font-bold border-b border-[#ccd8bf] dark:border-[#3b4437]">
                  <tr>
                    <th className="py-2.5 px-3">BM</th>
                    <th className="py-2.5 px-3">Servidor(a)</th>
                    <th className="py-2.5 px-3">Cargo / Turno</th>
                    <th className="py-2.5 px-3 text-center">Faltas Déb.</th>
                    <th className="py-2.5 px-3 text-center">Atestados</th>
                    <th className="py-2.5 px-3 text-center">TRE (Eleit.)</th>
                    <th className="py-2.5 px-3 text-center">Atrasos (min)</th>
                    <th className="py-2.5 px-3 text-right">Saldo Mês</th>
                    <th className="py-2.5 px-3 text-right">Saldo Acumulado</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6dd] dark:divide-[#333a2d]">
                  {servidoresColetivoMensalOrdenados.map((s) => (
                    <tr
                      key={s.funcionario.id}
                      className="hover:bg-[#f8f9f6] dark:hover:bg-[#262c22] transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#646d5f] dark:text-[#9aa494] whitespace-nowrap">
                        {s.funcionario.bm || "—"}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#242921] dark:text-[#eaece8]">
                        {s.funcionario.nome}
                      </td>
                      <td className="py-2.5 px-3 text-[#646d5f] dark:text-[#9aa494] whitespace-nowrap">
                        <span>{s.funcionario.cargo || "—"}</span>
                        {s.funcionario.turno && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded-sm bg-[#f1f3ed] dark:bg-[#272d25] text-[10px]">
                            {s.funcionario.turno}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {s.faltasDebito > 0 ? (
                          <span className="text-[#b83d1c] dark:text-[#f0896e]">{s.faltasDebito}</span>
                        ) : (
                          <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {s.faltasAtestado > 0 ? (
                          <span className="text-[#3d5028] dark:text-[#88b056]">{s.faltasAtestado}</span>
                        ) : (
                          <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {s.faltasTre > 0 ? (
                          <span className="text-[#3d5028] dark:text-[#88b056]">{s.faltasTre}</span>
                        ) : (
                          <span className="text-[#646d5f] dark:text-[#9aa494]">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">
                        {s.atrasosMin > 0 ? (
                          <span>
                            {s.atrasosMin}m{" "}
                            <span className="text-[10px] text-[#646d5f] dark:text-[#9aa494]">
                              ({s.atrasosQtd})
                            </span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        <span
                          className={
                            s.saldoMesMin > 0
                              ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                              : s.saldoMesMin < 0
                              ? "text-[#b83d1c] dark:text-[#f0896e]"
                              : "text-[#646d5f] dark:text-[#9aa494]"
                          }
                        >
                          {formatMinutes(s.saldoMesMin)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        <span
                          className={
                            s.saldoAcumuladoMin > 0
                              ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                              : s.saldoAcumuladoMin < 0
                              ? "text-[#b83d1c] dark:text-[#f0896e]"
                              : "text-[#646d5f] dark:text-[#9aa494]"
                          }
                        >
                          {formatMinutes(s.saldoAcumuladoMin)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            s.status === "alerta"
                              ? "bg-[#fdeee9] text-[#b83d1c] dark:bg-[#381c16] dark:text-[#f0896e]"
                              : s.status === "devedor"
                              ? "bg-[#fdeee9] text-[#b83d1c] dark:bg-[#381c16] dark:text-[#f0896e]"
                              : s.status === "credito"
                              ? "bg-[#eaf6ea] text-[#1d6e2e] dark:bg-[#19311e] dark:text-[#7ad48f]"
                              : "bg-[#eef1ed] text-[#535d51] dark:bg-[#272d25] dark:text-[#a8b3a4]"
                          }`}
                        >
                          {s.status === "alerta"
                            ? "Alerta"
                            : s.status === "devedor"
                            ? "Devedor"
                            : s.status === "credito"
                            ? "Crédito"
                            : "Em Dia"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================
            CASO 4: RELATÓRIO COLETIVO ANUAL
            ======================================================== */}
        {escopo === "coletivo" && periodicidade === "anual" && relColetivoAnual && (
          <div className="space-y-6">
            {/* Cabeçalho do Painel Coletivo Anual */}
            <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-4 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div>
                <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                  Exercício Anual da Escola
                </span>
                <span className="font-bold text-[#3d5028] dark:text-[#88b056] text-base">
                  Ano {relColetivoAnual.ano} (Consolidado)
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                    Total Servidores
                  </span>
                  <span className="font-bold text-[#242921] dark:text-[#eaece8]">
                    {relColetivoAnual.totalServidores} ativos
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase tracking-wider">
                    Com Apontamentos no Ano
                  </span>
                  <span className="font-bold text-[#b83d1c] dark:text-[#f0896e]">
                    {relColetivoAnual.servidoresComOcorrenciaAno} servidores
                  </span>
                </div>
              </div>
            </div>

            {/* KPI Cards Anuais da Escola */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              <div className="bg-[#fdeee9] dark:bg-[#381c16] p-3 rounded-xl border border-[#f7cbbe] dark:border-[#5b2a1f]">
                <span className="block text-[10px] font-bold text-[#b83d1c] dark:text-[#f0896e] uppercase">
                  Faltas Débito Ano
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#b83d1c] dark:text-[#f0896e]">
                  {relColetivoAnual.escolaFaltasDebitoAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Com débito</span>
              </div>

              <div className="bg-[#edf3e4] dark:bg-[#29341e] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#425232]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase">
                  Atestados Médicos
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relColetivoAnual.escolaFaltasAtestadoAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Faltas abonadas</span>
              </div>

              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#3d5028] dark:text-[#88b056] uppercase flex items-center gap-1">
                  🗳️ Ausências TRE
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#3d5028] dark:text-[#88b056]">
                  {relColetivoAnual.escolaFaltasTreAno}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Justiça Eleitoral</span>
              </div>

              <div className="bg-[#f8f9f6] dark:bg-[#262c22] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#444e3d]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Atrasos Totais Ano
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {relColetivoAnual.escolaAtrasosMinAno}m
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Minutos perdidos</span>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  relColetivoAnual.escolaSaldoAnoLiquidoMin >= 0
                    ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31]"
                    : "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Líquido Ano
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    relColetivoAnual.escolaSaldoAnoLiquidoMin >= 0
                      ? "text-[#1d6e2e] dark:text-[#7ad48f]"
                      : "text-[#b83d1c] dark:text-[#f0896e]"
                  }`}
                >
                  {formatMinutes(relColetivoAnual.escolaSaldoAnoLiquidoMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Balanço {relColetivoAnual.ano}</span>
              </div>

              <div className="bg-[#eef1ed] dark:bg-[#272d25] p-3 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437]">
                <span className="block text-[10px] font-bold text-[#646d5f] dark:text-[#9aa494] uppercase">
                  Saldo Acumulado
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#242921] dark:text-[#eaece8]">
                  {formatMinutes(relColetivoAnual.escolaSaldoAcumuladoTotalMin)}
                </span>
                <span className="block text-[10px] text-[#646d5f] dark:text-[#9aa494]">Geral acumulado</span>
              </div>
            </div>

            {/* Evolução Mês a Mês da Escola no Ano */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#242921] dark:text-[#eaece8]">
                Panorama Mensal Consolidado da Escola ({relColetivoAnual.ano})
              </h3>
              <div className="overflow-x-auto border border-[#ccd8bf] dark:border-[#3b4437] rounded-xl">
                <table className="w-full text-left text-xs text-[#242921] dark:text-[#eaece8]">
                  <thead className="bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] font-bold border-b border-[#ccd8bf] dark:border-[#3b4437]">
                    <tr>
                      <th className="py-2 px-3">Mês</th>
                      <th className="py-2 px-3 text-center">Faltas Déb.</th>
                      <th className="py-2 px-3 text-center">Atestados</th>
                      <th className="py-2 px-3 text-center">Faltas TRE</th>
                      <th className="py-2 px-3 text-center">Atrasos Totais</th>
                      <th className="py-2 px-3 text-center">Créditos</th>
                      <th className="py-2 px-3 text-right">Saldo Líquido Escolar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e6dd] dark:divide-[#333a2d]">
                    {relColetivoAnual.meses.map((m) => (
                      <tr key={m.monthKey} className="hover:bg-[#f8f9f6] dark:hover:bg-[#262c22]">
                        <td className="py-2 px-3 font-semibold">{m.rotuloMes}</td>
                        <td className="py-2 px-3 text-center font-mono text-[#b83d1c] dark:text-[#f0896e]">
                          {m.faltasDebito}
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-[#3d5028] dark:text-[#88b056]">
                          {m.faltasAtestado}
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-[#3d5028] dark:text-[#88b056]">
                          {m.faltasTre}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">{m.atrasosMin}m</td>
                        <td className="py-2 px-3 text-center font-mono text-[#1d6e2e] dark:text-[#7ad48f]">
                          +{m.creditosMin}m
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {formatMinutes(m.saldoEscolaMesMin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabela de Todos os Servidores no Ano */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 no-print">
                <h3 className="text-sm font-bold text-[#242921] dark:text-[#eaece8]">
                  Consolidado Anual por Servidor ({servidoresColetivoAnualOrdenados.length} listados)
                </h3>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#646d5f]" />
                  <input
                    type="text"
                    placeholder="Filtrar servidor..."
                    value={buscaTabelaColetiva}
                    onChange={(e) => setBuscaTabelaColetiva(e.target.value)}
                    className="bg-[#f8f9f6] dark:bg-[#262c22] border border-[#ccd8bf] dark:border-[#444e3d] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#242921] dark:text-[#eaece8]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto border border-[#ccd8bf] dark:border-[#3b4437] rounded-xl">
                <table className="w-full text-left text-xs text-[#242921] dark:text-[#eaece8]">
                  <thead className="bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#88b056] font-bold border-b border-[#ccd8bf] dark:border-[#3b4437]">
                    <tr>
                      <th className="py-2.5 px-3">BM</th>
                      <th className="py-2.5 px-3">Servidor(a)</th>
                      <th className="py-2.5 px-3">Cargo / Turno</th>
                      <th className="py-2.5 px-3 text-center">Faltas Déb.</th>
                      <th className="py-2.5 px-3 text-center">Atestados</th>
                      <th className="py-2.5 px-3 text-center">TRE (Eleit.)</th>
                      <th className="py-2.5 px-3 text-center">Atrasos Ano</th>
                      <th className="py-2.5 px-3 text-right">Saldo do Ano</th>
                      <th className="py-2.5 px-3 text-right">Saldo Acumulado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e6dd] dark:divide-[#333a2d]">
                    {servidoresColetivoAnualOrdenados.map((s) => (
                      <tr key={s.funcionario.id} className="hover:bg-[#f8f9f6] dark:hover:bg-[#262c22]">
                        <td className="py-2 px-3 font-mono text-[11px] text-[#646d5f] dark:text-[#9aa494]">
                          {s.funcionario.bm || "—"}
                        </td>
                        <td className="py-2 px-3 font-semibold text-[#242921] dark:text-[#eaece8]">
                          {s.funcionario.nome}
                        </td>
                        <td className="py-2 px-3 text-[#646d5f] dark:text-[#9aa494]">
                          {s.funcionario.cargo || "—"} • {s.funcionario.turno || "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-[#b83d1c] dark:text-[#f0896e]">
                          {s.faltasDebitoAno}
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-[#3d5028] dark:text-[#88b056]">
                          {s.faltasAtestadoAno}
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-[#3d5028] dark:text-[#88b056]">
                          {s.faltasTreAno}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">{s.atrasosMinAno}m</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {formatMinutes(s.saldoAnoMin)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {formatMinutes(s.saldoAcumuladoTotalMin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            RODAPÉ OFICIAL COM CAMPOS DE ASSINATURA E VALIDAÇÃO
            (Aparece na tela e na impressão de forma elegante)
            ======================================================== */}
        <div className="mt-12 pt-6 border-t border-[#ccd8bf] dark:border-[#3b4437]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center text-xs text-[#646d5f] dark:text-[#9aa494]">
            <div className="space-y-1">
              <div className="w-48 sm:w-64 border-b border-[#242921] dark:border-[#eaece8] mx-auto mb-2"></div>
              <p className="font-semibold text-[#242921] dark:text-[#eaece8]">
                {escopo === "individual" ? "Assinatura do(a) Servidor(a)" : "Coordenação Pedagógica / Apoio"}
              </p>
              <p className="text-[10px]">Ciente e de acordo com as informações apuradas</p>
            </div>
            <div className="space-y-1">
              <div className="w-48 sm:w-64 border-b border-[#242921] dark:border-[#eaece8] mx-auto mb-2"></div>
              <p className="font-semibold text-[#242921] dark:text-[#eaece8]">
                Direção Geral — EMDRA
              </p>
              <p className="text-[10px]">Visto da Direção Escolar • Carimbo e Assinatura</p>
            </div>
          </div>
          <p className="text-[10px] text-center text-[#646d5f] dark:text-[#9aa494] mt-6">
            Documento gerado eletronicamente pelo Sistema de Controle de Frequência e Banco de Horas da EMDRA.
          </p>
        </div>
      </div>

      {/* Modal de Confirmação para Apagar Falta / Atestado diretamente do Espelho de Ponto */}
      {registroParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in no-print">
          <div className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95 space-y-4">
            <button
              onClick={() => setRegistroParaExcluir(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl cursor-pointer"
              aria-label="Fechar modal"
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
                💡 O banco de horas e o espelho de ponto do servidor serão recalculados imediatamente.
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
                      name="escopoExclusaoRelatorios"
                      checked={apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(true)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar todo o período deste atestado ({registroParaExcluir.registrosRelacionadosIds.length} dias)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusaoRelatorios"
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
    </div>
  );
};
