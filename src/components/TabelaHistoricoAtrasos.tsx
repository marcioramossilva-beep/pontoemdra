import React, { useState, useMemo } from "react";
import {
  Clock,
  Download,
  Copy,
  Check,
  Search,
  Filter,
  ArrowUpDown,
  FileText,
  Printer,
  Calendar,
  User,
  AlertCircle,
  X,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Share2,
} from "lucide-react";
import { AppState, Funcionario } from "../types";
import {
  extrairHistoricoAtrasos,
  gerarTextoListaSimples,
  formatarTempoAtrasoExtenso,
  ItemAtrasoDetalhado,
  ResumoAtrasosServidor,
} from "../utils/atrasosCalculations";
import { FiltroPeriodo } from "../utils/calculations";

interface TabelaHistoricoAtrasosProps {
  state: AppState;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  filtroPeriodoPadrao?: FiltroPeriodo;
}

type TipoOrdenacao = "data_desc" | "data_asc" | "tempo_desc" | "nome_asc";
type ModoVisualizacao = "ocorrencias" | "servidores";

export const TabelaHistoricoAtrasos: React.FC<TabelaHistoricoAtrasosProps> = ({
  state,
  onShowToast,
  filtroPeriodoPadrao,
}) => {
  // Filtros locais
  const [termoBusca, setTermoBusca] = useState("");
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>(
    filtroPeriodoPadrao
      ? filtroPeriodoPadrao.tipo === "mes"
        ? filtroPeriodoPadrao.valor
        : filtroPeriodoPadrao.tipo === "ano"
        ? `ano-${filtroPeriodoPadrao.valor}`
        : "todos"
      : "todos"
  );
  const [filtroServidor, setFiltroServidor] = useState<string>("todos");
  const [ordenacao, setOrdenacao] = useState<TipoOrdenacao>("data_desc");
  const [modoVisualizacao, setModoVisualizacao] = useState<ModoVisualizacao>("ocorrencias");

  // Estado para o modal de exportação de lista simples
  const [showModalExportar, setShowModalExportar] = useState(false);
  const [formatoLista, setFormatoLista] = useState<"cronologico" | "por_servidor" | "tabela_texto">(
    "cronologico"
  );
  const [copiado, setCopiado] = useState(false);

  // Expansão no modo por servidores
  const [servidorExpandidoId, setServidorExpandidoId] = useState<string | null>(null);

  // Extração dos dados brutos com o filtro de período e servidor
  const dadosBase = useMemo(() => {
    return extrairHistoricoAtrasos(state, filtroPeriodo, filtroServidor);
  }, [state, filtroPeriodo, filtroServidor]);

  // Lista filtrada pelo termo de busca e ordenada
  const itensProcessados = useMemo(() => {
    let list = [...dadosBase.itens];

    if (termoBusca.trim()) {
      const q = termoBusca.toLowerCase().trim();
      list = list.filter(
        (it) =>
          it.funcionarioNome.toLowerCase().includes(q) ||
          it.funcionarioBm.toLowerCase().includes(q) ||
          it.funcionarioCargo.toLowerCase().includes(q) ||
          it.observacao.toLowerCase().includes(q) ||
          it.dataFormatada.includes(q)
      );
    }

    // Ordenação
    list.sort((a, b) => {
      if (ordenacao === "data_desc") return b.data.localeCompare(a.data);
      if (ordenacao === "data_asc") return a.data.localeCompare(b.data);
      if (ordenacao === "tempo_desc") return b.minutosAtraso - a.minutosAtraso;
      if (ordenacao === "nome_asc") return a.funcionarioNome.localeCompare(b.funcionarioNome);
      return 0;
    });

    return list;
  }, [dadosBase.itens, termoBusca, ordenacao]);

  // Resumos processados
  const resumosProcessados = useMemo(() => {
    let list = [...dadosBase.resumoPorServidor];

    if (termoBusca.trim()) {
      const q = termoBusca.toLowerCase().trim();
      list = list.filter(
        (res) =>
          res.funcionario.nome.toLowerCase().includes(q) ||
          (res.funcionario.bm && res.funcionario.bm.toLowerCase().includes(q)) ||
          (res.funcionario.cargo && res.funcionario.cargo.toLowerCase().includes(q))
      );
    }

    if (ordenacao === "nome_asc") {
      list.sort((a, b) => a.funcionario.nome.localeCompare(b.funcionario.nome));
    } else {
      list.sort((a, b) => b.totalMinutos - a.totalMinutos);
    }

    return list;
  }, [dadosBase.resumoPorServidor, termoBusca, ordenacao]);

  // Texto formatado da lista simples gerado sob demanda
  const textoListaSimples = useMemo(() => {
    let rotulo = "Todo o Histórico";
    if (filtroPeriodo === "2026-09") rotulo = "Setembro/2026";
    else if (filtroPeriodo === "2026-08") rotulo = "Agosto/2026";
    else if (filtroPeriodo.startsWith("ano-")) rotulo = `Ano ${filtroPeriodo.replace("ano-", "")}`;
    else if (filtroPeriodo !== "todos") rotulo = filtroPeriodo;

    return gerarTextoListaSimples(itensProcessados, resumosProcessados, formatoLista, rotulo);
  }, [itensProcessados, resumosProcessados, formatoLista, filtroPeriodo]);

  // Ação: Copiar para Área de Transferência
  const handleCopiarLista = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoListaSimples);
      } else {
        // Fallback
        const textarea = document.createElement("textarea");
        textarea.value = textoListaSimples;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiado(true);
      onShowToast("sucesso", "Lista simples copiada com sucesso para a área de transferência!");
      setTimeout(() => setCopiado(false), 2500);
    } catch (err) {
      console.error("Erro ao copiar texto:", err);
      onShowToast("erro", "Não foi possível copiar automaticamente para o teclado.");
    }
  };

  // Ação: Baixar arquivo .txt
  const handleBaixarArquivoTxt = () => {
    try {
      const blob = new Blob([textoListaSimples], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nomeArquivo = `historico-atrasos-emdra-${filtroPeriodo || "completo"}.txt`;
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

  // Ação: Baixar CSV
  const handleBaixarArquivoCsv = () => {
    try {
      const textoCsv = gerarTextoListaSimples(
        itensProcessados,
        resumosProcessados,
        "tabela_texto",
        filtroPeriodo
      );
      const blob = new Blob(["\uFEFF" + textoCsv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nomeArquivo = `atrasos-emdra-${filtroPeriodo || "completo"}.csv`;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast("sucesso", `Planilha CSV "${nomeArquivo}" baixada com sucesso!`);
    } catch (err) {
      console.error("Erro ao baixar CSV:", err);
      onShowToast("erro", "Falha ao gerar planilha CSV.");
    }
  };

  // Impressão da lista simples
  const handleImprimirLista = () => {
    const janela = window.open("", "_blank");
    if (!janela) {
      onShowToast("alerta", "Permita pop-ups no navegador para visualizar a impressão.");
      return;
    }

    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Histórico Simples de Atrasos - EMDRA</title>
          <style>
            body { font-family: monospace; font-size: 12px; line-height: 1.5; padding: 24px; color: #111; }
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

  return (
    <div
      id="componente-historico-atrasos"
      className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-2xs space-y-4"
    >
      {/* Cabeçalho do Componente */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#b84a28]/10 dark:bg-[#b84a28]/25 flex items-center justify-center text-[#b84a28] dark:text-[#f0896e] shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <span>Histórico Detalhado de Atrasos dos Funcionários</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#b84a28]/15 text-[#b84a28] dark:text-[#f0896e]">
                {itensProcessados.length} {itensProcessados.length === 1 ? "registro" : "registros"}
              </span>
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Controle individual de pontualidade, datas, minutos e tempo acumulado de atraso na EMDRA
            </p>
          </div>
        </div>

        {/* Botão de Exportar para Formato de Lista Simples (Solicitação Explícita) */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            id="btn-abrir-exportar-lista-simples"
            type="button"
            onClick={() => setShowModalExportar(true)}
            className="px-3.5 py-2 min-h-[40px] bg-[#165131] hover:bg-[#103e25] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            title="Exportar para formato de lista simples ou copiar texto"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Exportar Lista Simples</span>
          </button>
        </div>
      </div>

      {/* Cartões com Indicadores Executivos Interativos (KPIs com clique para filtrar/ordenar) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Card 1: Total de Ocorrências */}
        <button
          id="btn-kpi-total-atrasos"
          type="button"
          onClick={() => {
            setModoVisualizacao("ocorrencias");
            setOrdenacao("data_desc");
          }}
          className={`p-3 rounded-xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-[#b84a28]/40 ${
            modoVisualizacao === "ocorrencias" && ordenacao === "data_desc"
              ? "bg-neutral-100 dark:bg-[#2c3327] border-[#b84a28] dark:border-[#f0896e] shadow-xs"
              : "bg-neutral-50 dark:bg-[#252b21] border-neutral-200 dark:border-neutral-800 hover:border-[#b84a28]/60 hover:shadow-xs"
          }`}
          title="Clique para ver todas as ocorrências de atrasos em ordem cronológica"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
            Total de Atrasos
          </span>
          <p className="text-xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
            {dadosBase.estatisticas.totalOcorrencias}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400">
              ocorrências no período
            </span>
            <span className="text-[10px] font-bold text-[#b84a28] dark:text-[#f0896e] group-hover:underline">
              Cronológico →
            </span>
          </div>
        </button>

        {/* Card 2: Tempo Total Acumulado */}
        <button
          id="btn-kpi-tempo-total-acumulado"
          type="button"
          onClick={() => {
            setModoVisualizacao("por_servidor");
            setOrdenacao("tempo_desc");
          }}
          className={`p-3 rounded-xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-[#b84a28]/40 ${
            modoVisualizacao === "por_servidor" && ordenacao === "tempo_desc"
              ? "bg-[#fbe9e3] dark:bg-[#43231c] border-[#b84a28] dark:border-[#f0896e] shadow-xs"
              : "bg-[#fdf2ef] dark:bg-[#341d18] border-[#ecc5b6] dark:border-[#5a2e21] hover:border-[#b84a28] hover:shadow-xs"
          }`}
          title="Clique para ver o ranking dos servidores com maior tempo acumulado de atraso"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#b84a28] dark:text-[#f0896e] block mb-1">
            Tempo Total Acumulado
          </span>
          <p className="text-xl font-bold font-mono text-[#b84a28] dark:text-[#f0896e]">
            {formatarTempoAtrasoExtenso(dadosBase.estatisticas.totalMinutos)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
              {dadosBase.estatisticas.totalMinutos}m a compensar
            </span>
            <span className="text-[10px] font-bold text-[#b84a28] dark:text-[#f0896e] group-hover:underline">
              Ranking →
            </span>
          </div>
        </button>

        {/* Card 3: Servidores com Atraso */}
        <button
          id="btn-kpi-servidores-notificados"
          type="button"
          onClick={() => {
            setModoVisualizacao("por_servidor");
            setOrdenacao("nome_asc");
          }}
          className={`p-3 rounded-xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-[#165131]/40 ${
            modoVisualizacao === "por_servidor" && ordenacao === "nome_asc"
              ? "bg-neutral-100 dark:bg-[#2c3327] border-[#165131] dark:border-[#7ad48f] shadow-xs"
              : "bg-neutral-50 dark:bg-[#252b21] border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 hover:shadow-xs"
          }`}
          title="Clique para ver a relação alfabética de todos os servidores com atraso"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
            Servidores Notificados
          </span>
          <p className="text-xl font-bold font-mono text-neutral-800 dark:text-neutral-200">
            {dadosBase.estatisticas.totalServidoresAfetados}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400">
              com atrasos no período
            </span>
            <span className="text-[10px] font-bold text-[#165131] dark:text-[#7ad48f] group-hover:underline">
              Por Servidor →
            </span>
          </div>
        </button>

        {/* Card 4: Média por Ocorrência */}
        <button
          id="btn-kpi-media-por-atraso"
          type="button"
          onClick={() => {
            setModoVisualizacao("ocorrencias");
            setOrdenacao("tempo_desc");
          }}
          className={`p-3 rounded-xl border text-left cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-[#b84a28]/40 ${
            modoVisualizacao === "ocorrencias" && ordenacao === "tempo_desc"
              ? "bg-neutral-100 dark:bg-[#2c3327] border-[#b84a28] dark:border-[#f0896e] shadow-xs"
              : "bg-neutral-50 dark:bg-[#252b21] border-neutral-200 dark:border-neutral-800 hover:border-[#b84a28]/60 hover:shadow-xs"
          }`}
          title="Clique para ordenar as ocorrências pelos maiores atrasos individuais"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
            Média por Atraso
          </span>
          <p className="text-xl font-bold font-mono text-neutral-800 dark:text-neutral-200">
            {formatarTempoAtrasoExtenso(dadosBase.estatisticas.mediaMinutosPorOcorrencia)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[10px] text-neutral-400 truncate">
              maior: {formatarTempoAtrasoExtenso(dadosBase.estatisticas.maiorAtrasoMinutos)}
            </span>
            <span className="text-[10px] font-bold text-[#b84a28] dark:text-[#f0896e] group-hover:underline shrink-0">
              Maiores →
            </span>
          </div>
        </button>
      </div>

      {/* Barra de Filtros, Pesquisa e Modos */}
      <div className="p-3 rounded-xl bg-neutral-50/80 dark:bg-[#252b21] border border-[#d8e2cf] dark:border-[#3b4437] space-y-2.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Campo de Busca Rápida */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Buscar por nome do servidor, BM, cargo ou motivo..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            />
            {termoBusca && (
              <button
                onClick={() => setTermoBusca("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filtros em Linha: Período, Servidor, Ordenação */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Seletor de Período */}
            <select
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
            >
              <option value="todos">Todo o Ano Letivo (A partir de Set/2026)</option>
              <option value="2026-09">Setembro / 2026 (Atual)</option>
            </select>

            {/* Seletor de Servidor */}
            <select
              value={filtroServidor}
              onChange={(e) => setFiltroServidor(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer max-w-[170px] truncate"
            >
              <option value="todos">Todos os Servidores</option>
              {state.funcionarios
                .filter((f) => f.ativo)
                .sort((a, b) => a.nome.localeCompare(b.nome))
                .map((func) => (
                  <option key={func.id} value={func.id}>
                    {func.nome} {func.bm ? `(${func.bm})` : ""}
                  </option>
                ))}
            </select>

            {/* Seletor de Ordenação */}
            <select
              value={ordenacao}
              onChange={(e) => setOrdenacao(e.target.value as TipoOrdenacao)}
              className="py-1.5 px-2.5 text-xs rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#165131] cursor-pointer"
            >
              <option value="data_desc">Data (Mais recentes)</option>
              <option value="data_asc">Data (Mais antigos)</option>
              <option value="tempo_desc">Maior tempo de atraso</option>
              <option value="nome_asc">Nome do Servidor (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Alternador de Modo: Ocorrências Detalhadas vs. Consolidado por Servidor */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-neutral-200/60 dark:border-neutral-700/60">
          <div className="flex items-center gap-1.5 bg-neutral-200/60 dark:bg-neutral-800/60 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setModoVisualizacao("ocorrencias")}
              className={`px-3 py-1 font-bold rounded-md transition-all cursor-pointer ${
                modoVisualizacao === "ocorrencias"
                  ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              Tabela Cronológica de Ocorrências
            </button>
            <button
              type="button"
              onClick={() => setModoVisualizacao("servidores")}
              className={`px-3 py-1 font-bold rounded-md transition-all cursor-pointer ${
                modoVisualizacao === "servidores"
                  ? "bg-white dark:bg-[#1e221b] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              Quadro Agrupado por Servidor ({resumosProcessados.length})
            </button>
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Exibindo <strong>{itensProcessados.length}</strong> registro(s) de atraso
          </div>
        </div>
      </div>

      {/* Visualização 1: Tabela Detalhada com Nome, Data e Tempo Acumulado */}
      {modoVisualizacao === "ocorrencias" && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-100/90 dark:bg-[#252b21] text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-2.5 px-3 w-10 text-center">#</th>
                <th className="py-2.5 px-3">Nome do Funcionário</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Data do Atraso</th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">Tempo do Atraso</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Tempo Acumulado de Atraso
                </th>
                <th className="py-2.5 px-3">Observação / Justificativa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {itensProcessados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-400 dark:text-neutral-500">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <AlertCircle className="w-6 h-6 text-neutral-300 dark:text-neutral-600" />
                      <span className="font-semibold text-xs">
                        Nenhum registro de atraso encontrado com os filtros atuais.
                      </span>
                      <span className="text-[11px]">
                        Tente selecionar outro mês ou verificar outro funcionário.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                itensProcessados.map((item, index) => {
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-neutral-50/80 dark:hover:bg-[#252b21]/50 transition-colors"
                    >
                      {/* 1. Índice */}
                      <td className="py-3 px-3 text-center font-mono text-[11px] text-neutral-400">
                        {String(index + 1).padStart(2, "0")}
                      </td>

                      {/* 2. Coluna NOME DO FUNCIONÁRIO (com BM e Cargo) */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#b84a28]/10 dark:bg-[#b84a28]/25 text-[#b84a28] dark:text-[#f0896e] flex items-center justify-center font-bold text-xs shrink-0">
                            {item.funcionarioNome.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-neutral-900 dark:text-neutral-100 block truncate">
                              {item.funcionarioNome}
                            </span>
                            <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 dark:text-neutral-400 flex-wrap">
                              {item.funcionarioBm && (
                                <span className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.2 rounded font-semibold text-neutral-600 dark:text-neutral-300">
                                  BM: {item.funcionarioBm}
                                </span>
                              )}
                              {item.funcionarioCargo && <span>{item.funcionarioCargo}</span>}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 3. Coluna DATA */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200">
                            {item.dataFormatada}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 font-semibold">
                            {item.diaSemana}
                          </span>
                        </div>
                      </td>

                      {/* 4. Coluna TEMPO DO ATRASO (específico deste registro) */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-mono font-bold text-xs border border-rose-200/80 dark:border-rose-900/60">
                          <Clock className="w-3 h-3 text-rose-600" />
                          <span>{formatarTempoAtrasoExtenso(item.minutosAtraso)}</span>
                          <span className="text-[10px] font-normal text-rose-500">
                            ({item.minutosAtraso} min)
                          </span>
                        </span>
                      </td>

                      {/* 5. Coluna TEMPO ACUMULADO DE ATRASO (Solicitação Obrigatória) */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-block text-right">
                          <span className="font-mono font-black text-xs text-[#b84a28] dark:text-[#f0896e] block">
                            {formatarTempoAtrasoExtenso(item.minutosAcumuladosAteData)}
                          </span>
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block">
                            {item.numeroOcorrenciaServidor}ª ocorrência do servidor (total:{" "}
                            {formatarTempoAtrasoExtenso(item.minutosAcumuladosTotalServidor)})
                          </span>
                        </div>
                      </td>

                      {/* 6. Coluna OBSERVAÇÃO / JUSTIFICATIVA */}
                      <td className="py-3 px-3">
                        <div className="max-w-xs text-neutral-600 dark:text-neutral-400 text-xs">
                          <span>{item.observacao}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Visualização 2: Quadro Consolidado Agrupado por Servidor */}
      {modoVisualizacao === "servidores" && (
        <div className="space-y-2.5">
          {resumosProcessados.length === 0 ? (
            <div className="py-8 text-center text-neutral-400 dark:text-neutral-500 bg-neutral-50 dark:bg-[#252b21] rounded-xl">
              Nenhum servidor com atraso encontrado no filtro.
            </div>
          ) : (
            resumosProcessados.map((resumo) => {
              const expandido = servidorExpandidoId === resumo.funcionario.id;

              return (
                <div
                  key={resumo.funcionario.id}
                  className="rounded-xl border border-[#ccd8bf] dark:border-[#384433] bg-neutral-50/40 dark:bg-[#252b21]/40 overflow-hidden transition-all"
                >
                  <div
                    onClick={() =>
                      setServidorExpandidoId(expandido ? null : resumo.funcionario.id)
                    }
                    className="p-3.5 flex items-center justify-between flex-wrap gap-3 cursor-pointer hover:bg-neutral-100/60 dark:hover:bg-[#252b21] transition-colors select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#b84a28]/15 dark:bg-[#b84a28]/30 text-[#b84a28] dark:text-[#f0896e] flex items-center justify-center font-bold text-sm">
                        {resumo.funcionario.nome.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                          <span>{resumo.funcionario.nome}</span>
                          {resumo.funcionario.bm && (
                            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-semibold">
                              BM: {resumo.funcionario.bm}
                            </span>
                          )}
                        </h4>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {resumo.funcionario.cargo || "Lotação EMDRA"} • {resumo.totalAtrasos}{" "}
                          {resumo.totalAtrasos === 1 ? "ocorrência" : "ocorrências"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 block">
                          Tempo Acumulado Total
                        </span>
                        <span className="text-base font-black font-mono text-[#b84a28] dark:text-[#f0896e]">
                          {formatarTempoAtrasoExtenso(resumo.totalMinutos)}
                        </span>
                        <span className="text-[10px] text-neutral-400 block">
                          ({resumo.totalMinutos} minutos)
                        </span>
                      </div>

                      <button
                        type="button"
                        className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                        title={expandido ? "Ocultar detalhe" : "Ver detalhe dos atrasos"}
                      >
                        {expandido ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* Detalhamento expandido com cada atraso do servidor */}
                  {expandido && (
                    <div className="p-3.5 bg-white dark:bg-[#1e221b] border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                      <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block">
                        Detalhamento cronológico das ocorrências deste servidor:
                      </span>
                      <div className="space-y-1.5">
                        {resumo.ocorrencias.map((oc, idx) => (
                          <div
                            key={oc.id}
                            className="p-2 rounded-lg bg-neutral-50 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-neutral-400 w-5">
                                #{idx + 1}
                              </span>
                              <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200">
                                {oc.dataFormatada} ({oc.diaSemana})
                              </span>
                              <span className="text-neutral-500 truncate max-w-xs">
                                — {oc.observacao}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 font-mono">
                              <span className="text-rose-700 dark:text-rose-400 font-bold">
                                +{formatarTempoAtrasoExtenso(oc.minutosAtraso)}
                              </span>
                              <span className="text-[11px] text-neutral-400">
                                Acumulado até o dia:{" "}
                                <strong>{formatarTempoAtrasoExtenso(oc.minutosAcumuladosAteData)}</strong>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MODAL DE EXPORTAÇÃO PARA FORMATO DE LISTA SIMPLES (Solicitação Explícita) */}
      {showModalExportar && (
        <div
          id="modal-exportar-lista-simples"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#1e221b] rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Cabeçalho do Modal */}
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 flex items-center justify-center text-[#165131] dark:text-[#7ad48f]">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    Exportar Histórico para Formato de Lista Simples
                  </h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Formato limpo e padronizado para impressão, memorandos internos ou compartilhamento
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowModalExportar(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controles de Formato */}
            <div className="p-3.5 bg-neutral-50 dark:bg-[#252b21] border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  Modelo de Lista:
                </span>
                <button
                  type="button"
                  onClick={() => setFormatoLista("cronologico")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    formatoLista === "cronologico"
                      ? "bg-[#165131] text-white shadow-2xs"
                      : "bg-white dark:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  Lista Cronológica Simples
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoLista("por_servidor")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    formatoLista === "por_servidor"
                      ? "bg-[#165131] text-white shadow-2xs"
                      : "bg-white dark:bg-[#1e221b] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  Resumo Agrupado por Servidor
                </button>
              </div>

              <div className="text-[11px] font-mono text-neutral-500">
                {itensProcessados.length} linhas geradas
              </div>
            </div>

            {/* Caixa de Pré-Visualização em Texto Puro */}
            <div className="p-4 flex-1 overflow-y-auto bg-neutral-900 text-neutral-100 font-mono text-xs select-all">
              <pre className="whitespace-pre-wrap leading-relaxed font-mono">
                {textoListaSimples}
              </pre>
            </div>

            {/* Rodapé com Botões de Ação */}
            <div className="p-3.5 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1e221b]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopiarLista}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                    copiado
                      ? "bg-emerald-600 text-white"
                      : "bg-[#165131] hover:bg-[#103e25] text-white"
                  }`}
                >
                  {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiado ? "Copiado para a Área de Transferência!" : "Copiar Lista Simples"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBaixarArquivoTxt}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center gap-1.5 cursor-pointer"
                  title="Baixar arquivo de texto .txt"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar .TXT</span>
                </button>

                <button
                  type="button"
                  onClick={handleBaixarArquivoCsv}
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
                  onClick={handleImprimirLista}
                  className="px-3 py-2 text-xs font-semibold rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowModalExportar(false)}
                  className="px-3 py-2 text-xs font-semibold rounded-xl text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
