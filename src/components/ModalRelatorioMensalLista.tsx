import React, { useState, useMemo } from "react";
import {
  FileText,
  Calendar,
  Download,
  Copy,
  Check,
  Printer,
  X,
  Search,
  Users,
  Clock,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  AlignLeft,
  ListOrdered,
  Table as TableIcon,
} from "lucide-react";
import { AppState } from "../types";
import {
  calcularRelatorioMensalFuncionarios,
  gerarTextoRelatorioListaSimples,
  gerarCsvRelatorioMensal,
  obterMesesDisponiveis,
  formatarMinutosSimples,
  FormatoListaSimples,
  ItemRelatorioMensalFuncionario,
} from "../utils/relatorioMensalSimples";
import { formatMinutes } from "../utils/dateUtils";

interface ModalRelatorioMensalListaProps {
  state: AppState;
  mesInicial?: string;
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
}

type TipoOrdenacao = "nome_asc" | "faltas_desc" | "atrasos_desc" | "saldo_asc" | "saldo_desc";
type ModoAbaInterna = "tabela" | "texto_puro";

export const ModalRelatorioMensalLista: React.FC<ModalRelatorioMensalListaProps> = ({
  state,
  mesInicial = "2026-09",
  isOpen,
  onClose,
  onShowToast,
}) => {
  // Lista de meses disponíveis
  const listaMeses = useMemo(() => obterMesesDisponiveis(state), [state]);

  // Mês selecionado via interface
  const [mesSelecionado, setMesSelecionado] = useState<string>(() => {
    if (mesInicial && listaMeses.some((m) => m.key === mesInicial)) {
      return mesInicial;
    }
    return listaMeses[0]?.key || "2026-09";
  });

  // Filtros internos
  const [termoBusca, setTermoBusca] = useState("");
  const [apenasComOcorrencias, setApenasComOcorrencias] = useState(false);
  const [ordenacao, setOrdenacao] = useState<TipoOrdenacao>("nome_asc");
  const [modoAba, setModoAba] = useState<ModoAbaInterna>("texto_puro");
  const [formatoTexto, setFormatoTexto] = useState<FormatoListaSimples>("detalhado");
  const [copiado, setCopiado] = useState(false);

  // Calcula o relatório para o mês selecionado
  const relatorio = useMemo(() => {
    return calcularRelatorioMensalFuncionarios(state, mesSelecionado, true);
  }, [state, mesSelecionado]);

  // Lista filtrada e ordenada para a tabela
  const itensProcessados = useMemo(() => {
    let list = [...relatorio.itens];

    if (apenasComOcorrencias) {
      list = list.filter((it) => it.temOcorrenciasNoMes);
    }

    if (termoBusca.trim()) {
      const q = termoBusca.toLowerCase().trim();
      list = list.filter(
        (it) =>
          it.nome.toLowerCase().includes(q) ||
          it.bm.toLowerCase().includes(q) ||
          it.cargo.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (ordenacao === "nome_asc") return a.nome.localeCompare(b.nome);
      if (ordenacao === "faltas_desc") return b.totalFaltas - a.totalFaltas || a.nome.localeCompare(b.nome);
      if (ordenacao === "atrasos_desc") return b.totalAtrasos - a.totalAtrasos || a.nome.localeCompare(b.nome);
      if (ordenacao === "saldo_asc") return a.saldoMesMinutos - b.saldoMesMinutos;
      if (ordenacao === "saldo_desc") return b.saldoMesMinutos - a.saldoMesMinutos;
      return 0;
    });

    return list;
  }, [relatorio.itens, apenasComOcorrencias, termoBusca, ordenacao]);

  // Texto gerado da lista simples
  const textoListaSimples = useMemo(() => {
    return gerarTextoRelatorioListaSimples(relatorio, formatoTexto);
  }, [relatorio, formatoTexto]);

  // Navegação de mês anterior / próximo
  const indexMesAtual = listaMeses.findIndex((m) => m.key === mesSelecionado);
  const temAnterior = indexMesAtual < listaMeses.length - 1;
  const temProximo = indexMesAtual > 0;

  const handleMesAnterior = () => {
    if (temAnterior) {
      setMesSelecionado(listaMeses[indexMesAtual + 1].key);
    }
  };

  const handleMesProximo = () => {
    if (temProximo) {
      setMesSelecionado(listaMeses[indexMesAtual - 1].key);
    }
  };

  // Ação: Copiar Lista Simples
  const handleCopiarLista = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoListaSimples);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = textoListaSimples;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiado(true);
      onShowToast("sucesso", `Lista simples de ${relatorio.rotuloMes} copiada com sucesso!`);
      setTimeout(() => setCopiado(false), 2500);
    } catch (err) {
      console.error("Erro ao copiar texto:", err);
      onShowToast("erro", "Não foi possível copiar para a área de transferência.");
    }
  };

  // Ação: Baixar Arquivo .TXT
  const handleBaixarTxt = () => {
    try {
      const blob = new Blob([textoListaSimples], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nomeArquivo = `relatorio-mensal-emdra-${mesSelecionado}.txt`;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast("sucesso", `Arquivo "${nomeArquivo}" baixado com sucesso!`);
    } catch (err) {
      console.error("Erro ao baixar TXT:", err);
      onShowToast("erro", "Falha ao gerar o arquivo de texto.");
    }
  };

  // Ação: Baixar Planilha .CSV
  const handleBaixarCsv = () => {
    try {
      const csvContent = gerarCsvRelatorioMensal(relatorio);
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nomeArquivo = `relatorio-mensal-emdra-${mesSelecionado}.csv`;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast("sucesso", `Planilha CSV "${nomeArquivo}" baixada com sucesso!`);
    } catch (err) {
      console.error("Erro ao baixar CSV:", err);
      onShowToast("erro", "Falha ao gerar a planilha CSV.");
    }
  };

  // Ação: Imprimir
  const handleImprimir = () => {
    const janela = window.open("", "_blank");
    if (!janela) {
      onShowToast("alerta", "Permita pop-ups no navegador para visualizar a impressão.");
      return;
    }

    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Relatório Mensal - EMDRA (${relatorio.rotuloMes})</title>
          <style>
            body { font-family: monospace; font-size: 11px; line-height: 1.45; padding: 24px; color: #111; }
            pre { white-space: pre-wrap; word-break: break-word; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <pre>${textoListaSimples}</pre>
          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `);
    janela.document.close();
  };

  if (!isOpen) return null;

  return (
    <div
      id="modal-relatorio-mensal-lista-simples"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* 1. Cabeçalho Principal do Modal com Seletor do Mês */}
        <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#252b21]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#165131] text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>Relatório em Lista Simples: Faltas, Atrasos e Banco de Horas</span>
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Totais individuais de todos os servidores da EMDRA para o mês selecionado
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="self-end sm:self-center p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
            title="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Barra de Seleção do Mês Específico via Interface (Requisito Principal) */}
        <div className="p-3 sm:p-4 bg-white dark:bg-[#1e221b] border-b border-neutral-100 dark:border-neutral-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Seletor com Navegação de Mês */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300 whitespace-nowrap flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
              <span>Mês de Referência:</span>
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleMesAnterior}
                disabled={!temAnterior}
                className="p-1.5 rounded-lg border border-[#ccd8bf] dark:border-[#3b4437] bg-neutral-50 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#2e3629] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                id="select-mes-relatorio-simples"
                value={mesSelecionado}
                onChange={(e) => setMesSelecionado(e.target.value)}
                className="py-1.5 px-3 text-xs sm:text-sm font-bold rounded-xl bg-neutral-50 dark:bg-[#252b21] border border-[#165131]/40 text-[#165131] dark:text-[#7ad48f] focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
              >
                {listaMeses.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} {m.key === "2026-09" ? "★ (Atual)" : ""}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleMesProximo}
                disabled={!temProximo}
                className="p-1.5 rounded-lg border border-[#ccd8bf] dark:border-[#3b4437] bg-neutral-50 dark:bg-[#252b21] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#2e3629] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Alternador de Modo: Texto Puro de Lista Simples vs Tabela Interativa */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setModoAba("texto_puro")}
                className={`px-3 py-1.5 font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  modoAba === "texto_puro"
                    ? "bg-[#165131] text-white shadow-2xs"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
                <span>Lista em Texto Simples</span>
              </button>
              <button
                type="button"
                onClick={() => setModoAba("tabela")}
                className={`px-3 py-1.5 font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  modoAba === "tabela"
                    ? "bg-[#165131] text-white shadow-2xs"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Tabela Interativa</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Cards com os Totais da Escola no Mês Escolhido */}
        <div className="p-3 sm:p-4 bg-neutral-50/80 dark:bg-[#252b21]/50 border-b border-neutral-100 dark:border-neutral-800">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* Card 1: Servidores Avaliados */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800">
              <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-0.5">
                Total de Servidores
              </span>
              <p className="text-lg font-bold font-mono text-neutral-800 dark:text-neutral-100">
                {relatorio.totais.totalServidores}
              </p>
              <span className="text-[10px] text-neutral-400 block">
                {relatorio.rotuloMes}
              </span>
            </div>

            {/* Card 2: Total de Faltas no Mês */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800">
              <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block mb-0.5">
                Total de Faltas no Mês
              </span>
              <p className="text-lg font-bold font-mono text-rose-700 dark:text-rose-400">
                {relatorio.totais.totalFaltasEscola}
              </p>
              <span className="text-[10px] text-neutral-400 block truncate">
                {relatorio.totais.totalFaltasDebitoEscola} débito • {relatorio.totais.totalFaltasAtestadoEscola} atestado
              </span>
            </div>

            {/* Card 3: Total de Atrasos no Mês */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800">
              <span className="text-[10px] uppercase font-bold text-[#b84a28] dark:text-[#f0896e] block mb-0.5">
                Total de Atrasos no Mês
              </span>
              <p className="text-lg font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
                {relatorio.totais.totalAtrasosEscola}
              </p>
              <span className="text-[10px] text-neutral-400 block">
                {formatarMinutosSimples(relatorio.totais.totalMinutosAtrasosEscola)} devidos
              </span>
            </div>

            {/* Card 4: Saldo do Banco no Mês */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-200 dark:border-neutral-800">
              <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-0.5">
                Banco da Escola no Mês
              </span>
              <p
                className={`text-lg font-bold font-mono ${
                  relatorio.totais.saldoLiquidoEscolaMes > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : relatorio.totais.saldoLiquidoEscolaMes < 0
                    ? "text-[#b84a28] dark:text-[#f0896e]"
                    : "text-neutral-700 dark:text-neutral-300"
                }`}
              >
                {formatMinutes(relatorio.totais.saldoLiquidoEscolaMes)}
              </p>
              <span className="text-[10px] text-neutral-400 block">
                {relatorio.totais.saldoLiquidoEscolaMes < 0 ? "débito total" : "saldo líquido"}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Conteúdo Principal */}
        {modoAba === "texto_puro" ? (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Opções de Formatação do Texto */}
            <div className="p-3 bg-neutral-100/70 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-700 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  Modelo da Lista:
                </span>
                <button
                  type="button"
                  onClick={() => setFormatoTexto("detalhado")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    formatoTexto === "detalhado"
                      ? "bg-[#165131] text-white shadow-2xs"
                      : "bg-white dark:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700"
                  }`}
                >
                  Lista Completa Numerada
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoTexto("compacto")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    formatoTexto === "compacto"
                      ? "bg-[#165131] text-white shadow-2xs"
                      : "bg-white dark:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700"
                  }`}
                >
                  Lista Compacta (1 Linha)
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoTexto("ocorrencias_apenas")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    formatoTexto === "ocorrencias_apenas"
                      ? "bg-[#165131] text-white shadow-2xs"
                      : "bg-white dark:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700"
                  }`}
                >
                  Apenas com Apontamentos ({relatorio.itens.filter((i) => i.temOcorrenciasNoMes).length})
                </button>
              </div>

              <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                {relatorio.itens.length} servidores avaliados em {relatorio.rotuloMes}
              </div>
            </div>

            {/* Visualizador de Texto Puro em Bloco Escuro */}
            <div className="flex-1 p-4 overflow-y-auto bg-neutral-900 text-neutral-100 font-mono text-xs select-all">
              <pre className="whitespace-pre-wrap leading-relaxed font-mono font-normal">
                {textoListaSimples}
              </pre>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Barra de Filtros da Tabela */}
            <div className="p-3 bg-neutral-50 dark:bg-[#252b21] border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={termoBusca}
                  onChange={(e) => setTermoBusca(e.target.value)}
                  placeholder="Buscar funcionário pelo nome, BM ou cargo..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-[#1e221b] border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={apenasComOcorrencias}
                    onChange={(e) => setApenasComOcorrencias(e.target.checked)}
                    className="rounded text-[#165131] focus:ring-[#165131]"
                  />
                  <span>Somente com faltas/atrasos/saldo</span>
                </label>

                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as TipoOrdenacao)}
                  className="py-1.5 px-2 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  <option value="nome_asc">Nome (A-Z)</option>
                  <option value="faltas_desc">Mais Faltas no Mês</option>
                  <option value="atrasos_desc">Mais Atrasos no Mês</option>
                  <option value="saldo_asc">Maior Débito no Mês</option>
                  <option value="saldo_desc">Maior Crédito no Mês</option>
                </select>
              </div>
            </div>

            {/* Tabela Interativa de Servidores */}
            <div className="flex-1 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-100 dark:bg-[#252b21] sticky top-0 text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-2.5 px-3 w-8 text-center">#</th>
                    <th className="py-2.5 px-3">Funcionário</th>
                    <th className="py-2.5 px-3 text-center">Faltas no Mês</th>
                    <th className="py-2.5 px-3 text-center">Atrasos no Mês</th>
                    <th className="py-2.5 px-3 text-right">Banco no Mês</th>
                    <th className="py-2.5 px-3 text-right">Saldo Acumulado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {itensProcessados.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-neutral-400">
                        Nenhum funcionário encontrado para o filtro.
                      </td>
                    </tr>
                  ) : (
                    itensProcessados.map((item, index) => (
                      <tr
                        key={item.funcionarioId}
                        className="hover:bg-neutral-50/80 dark:hover:bg-[#252b21]/50 transition-colors"
                      >
                        <td className="py-2.5 px-3 text-center font-mono text-neutral-400">
                          {String(index + 1).padStart(2, "0")}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="min-w-0">
                            <span className="font-bold text-neutral-900 dark:text-neutral-100 block truncate">
                              {item.nome}
                            </span>
                            <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                              {item.bm && (
                                <span className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.2 rounded font-semibold">
                                  BM: {item.bm}
                                </span>
                              )}
                              <span>{item.cargo}</span>
                            </div>
                          </div>
                        </td>
                        {/* Faltas */}
                        <td className="py-2.5 px-3 text-center">
                          {item.totalFaltas > 0 ? (
                            <span className="inline-flex flex-col items-center">
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                                {item.totalFaltas} {item.totalFaltas === 1 ? "falta" : "faltas"}
                              </span>
                              <span className="text-[9px] text-neutral-400 mt-0.5">
                                {item.faltasDebito > 0 ? `${item.faltasDebito} débito` : ""}
                                {item.faltasAtestado > 0 ? ` ${item.faltasAtestado} atestado` : ""}
                              </span>
                            </span>
                          ) : (
                            <span className="text-neutral-400 font-mono">0</span>
                          )}
                        </td>
                        {/* Atrasos */}
                        <td className="py-2.5 px-3 text-center">
                          {item.totalAtrasos > 0 ? (
                            <span className="inline-flex flex-col items-center">
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#b84a28]/15 text-[#b84a28] dark:text-[#f0896e]">
                                {item.totalAtrasos} ({formatarMinutosSimples(item.minutosAtraso)})
                              </span>
                            </span>
                          ) : (
                            <span className="text-neutral-400 font-mono">0</span>
                          )}
                        </td>
                        {/* Banco de Horas no Mês */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              item.saldoMesMinutos > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : item.saldoMesMinutos < 0
                                ? "text-[#b84a28] dark:text-[#f0896e]"
                                : "text-neutral-500"
                            }
                          >
                            {item.saldoMesFormatado}
                          </span>
                        </td>
                        {/* Saldo Geral Acumulado */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              item.saldoAcumuladoMinutos > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : item.saldoAcumuladoMinutos < 0
                                ? "text-[#b84a28] dark:text-[#f0896e]"
                                : "text-neutral-500"
                            }
                          >
                            {item.saldoAcumuladoFormatado}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. Rodapé com Botões de Ação de Exportação (Requisito Explícito) */}
        <div className="p-3.5 sm:p-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#1e221b] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Botão Copiar Lista Simples */}
            <button
              id="btn-copiar-relatorio-lista-simples"
              type="button"
              onClick={handleCopiarLista}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                copiado
                  ? "bg-emerald-600 text-white"
                  : "bg-[#165131] hover:bg-[#103e25] text-white"
              }`}
            >
              {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiado ? "Copiado com Sucesso!" : "Copiar Lista Simples"}</span>
            </button>

            {/* Botão Baixar .TXT */}
            <button
              id="btn-baixar-txt-relatorio-mensal"
              type="button"
              onClick={handleBaixarTxt}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center gap-1.5 cursor-pointer"
              title="Baixar lista em arquivo de texto formatado"
            >
              <Download className="w-4 h-4" />
              <span>Baixar .TXT</span>
            </button>

            {/* Botão Baixar .CSV */}
            <button
              id="btn-baixar-csv-relatorio-mensal"
              type="button"
              onClick={handleBaixarCsv}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center gap-1.5 cursor-pointer"
              title="Baixar em formato de planilha CSV"
            >
              <Download className="w-4 h-4" />
              <span>Baixar .CSV</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleImprimir}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
