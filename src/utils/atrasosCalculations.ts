import { AppState, Funcionario, Registro } from "../types";
import { formatMinutes } from "./dateUtils";

export interface ItemAtrasoDetalhado {
  id: string;
  funcionarioId: string;
  funcionarioNome: string;
  funcionarioBm: string;
  funcionarioCargo: string;
  data: string; // AAAA-MM-DD
  dataFormatada: string;
  diaSemana: string;
  minutosAtraso: number;
  minutosAcumuladosAteData: number; // acumulado cronológico até esta ocorrência
  minutosAcumuladosTotalServidor: number; // acumulado total do servidor no período
  totalOcorrenciasServidor: number;
  numeroOcorrenciaServidor: number;
  observacao: string;
  origem: string;
}

export interface ResumoAtrasosServidor {
  funcionario: Funcionario;
  totalAtrasos: number;
  totalMinutos: number;
  mediaMinutos: number;
  primeiroAtrasoData: string;
  ultimoAtrasoData: string;
  ocorrencias: ItemAtrasoDetalhado[];
}

export interface EstatisticasAtrasos {
  totalOcorrencias: number;
  totalMinutos: number;
  totalServidoresAfetados: number;
  mediaMinutosPorOcorrencia: number;
  maiorAtrasoMinutos: number;
  servidorComMaisAtrasos: { nome: string; quantidade: number; minutos: number } | null;
}

const DIAS_SEMANA_ABREV = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Formata minutos no padrão descritivo amigável (ex: "45 min", "1h 30min", "2h 00min").
 */
export function formatarTempoAtrasoExtenso(minutos: number): string {
  if (!minutos || minutos <= 0) return "0 min";
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}min`;
}

/**
 * Converte data AAAA-MM-DD para DD/MM/AAAA.
 */
export function formatarDataBr(dataIso: string): string {
  if (!dataIso || !dataIso.includes("-")) return dataIso || "";
  const parts = dataIso.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dataIso;
}

/**
 * Retorna o dia da semana abreviado para a data no fuso local/UTC seguro.
 */
export function getDiaSemanaAbrev(dataIso: string): string {
  if (!dataIso) return "";
  try {
    const [y, m, d] = dataIso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return DIAS_SEMANA_ABREV[date.getDay()] || "";
  } catch {
    return "";
  }
}

/**
 * Extrai e calcula o histórico detalhado de atrasos com tempo acumulado.
 */
export function extrairHistoricoAtrasos(
  state: AppState,
  filtroMesOuAno?: string, // "2026-09", "ano-2026", "todos" ou undefined
  funcionarioIdFiltro?: string
): {
  itens: ItemAtrasoDetalhado[];
  resumoPorServidor: ResumoAtrasosServidor[];
  estatisticas: EstatisticasAtrasos;
} {
  const funcMap = new Map<string, Funcionario>();
  state.funcionarios.forEach((f) => funcMap.set(f.id, f));

  // Filtra registros ativos de atraso
  let registrosAtraso = state.registros.filter((r) => {
    if (r.excluidoEm) return false;
    if (r.tipo !== "atraso") return false;

    // Filtro de funcionário
    if (funcionarioIdFiltro && funcionarioIdFiltro !== "todos") {
      if (r.funcionarioId !== funcionarioIdFiltro) return false;
    }

    // Filtro de período
    if (filtroMesOuAno && filtroMesOuAno !== "todos") {
      if (filtroMesOuAno.startsWith("ano-")) {
        const ano = filtroMesOuAno.replace("ano-", "");
        if (!r.data?.startsWith(ano)) return false;
      } else {
        if (!r.data?.startsWith(filtroMesOuAno)) return false;
      }
    }

    return true;
  });

  // Ordena cronologicamente crescente para cálculo correto do acumulado progressivo
  registrosAtraso.sort((a, b) => a.data.localeCompare(b.data));

  // Mapa para acumular por funcionário cronologicamente
  const acumuladoPorServidor = new Map<
    string,
    {
      totalMin: number;
      ocorrencias: number;
    }
  >();

  // Primeiro passo: calcula totais gerais por servidor
  const totaisGeraisServidor = new Map<string, number>();
  registrosAtraso.forEach((reg) => {
    const min = reg.minutos && reg.minutos > 0 ? Number(reg.minutos) : 0;
    const atual = totaisGeraisServidor.get(reg.funcionarioId) || 0;
    totaisGeraisServidor.set(reg.funcionarioId, atual + min);
  });

  // Segundo passo: constrói os itens detalhados com acumulado progressivo
  const itens: ItemAtrasoDetalhado[] = [];

  for (const reg of registrosAtraso) {
    const func = funcMap.get(reg.funcionarioId);
    const minAtraso = reg.minutos && reg.minutos > 0 ? Number(reg.minutos) : 0;

    const servAcum = acumuladoPorServidor.get(reg.funcionarioId) || {
      totalMin: 0,
      ocorrencias: 0,
    };

    servAcum.totalMin += minAtraso;
    servAcum.ocorrencias += 1;
    acumuladoPorServidor.set(reg.funcionarioId, servAcum);

    const totalServidorNoFiltro = totaisGeraisServidor.get(reg.funcionarioId) || minAtraso;

    itens.push({
      id: reg.id,
      funcionarioId: reg.funcionarioId,
      funcionarioNome: func?.nome || "Servidor não identificado",
      funcionarioBm: func?.bm || "S/M",
      funcionarioCargo: func?.cargo || "Cargo não especificado",
      data: reg.data,
      dataFormatada: formatarDataBr(reg.data),
      diaSemana: getDiaSemanaAbrev(reg.data),
      minutosAtraso: minAtraso,
      minutosAcumuladosAteData: servAcum.totalMin,
      minutosAcumuladosTotalServidor: totalServidorNoFiltro,
      totalOcorrenciasServidor: servAcum.ocorrencias,
      numeroOcorrenciaServidor: servAcum.ocorrencias,
      observacao: reg.observacao || "Atraso na entrada",
      origem: reg.origem || "manual",
    });
  }

  // Agrupamento por servidor para visualização consolidada
  const servidoresMap = new Map<string, ResumoAtrasosServidor>();

  for (const item of itens) {
    const func = funcMap.get(item.funcionarioId);
    if (!func) continue;

    if (!servidoresMap.has(item.funcionarioId)) {
      servidoresMap.set(item.funcionarioId, {
        funcionario: func,
        totalAtrasos: 0,
        totalMinutos: 0,
        mediaMinutos: 0,
        primeiroAtrasoData: item.data,
        ultimoAtrasoData: item.data,
        ocorrencias: [],
      });
    }

    const resumo = servidoresMap.get(item.funcionarioId)!;
    resumo.totalAtrasos += 1;
    resumo.totalMinutos += item.minutosAtraso;
    resumo.ocorrencias.push(item);

    if (item.data < resumo.primeiroAtrasoData) resumo.primeiroAtrasoData = item.data;
    if (item.data > resumo.ultimoAtrasoData) resumo.ultimoAtrasoData = item.data;
  }

  const resumoPorServidor = Array.from(servidoresMap.values()).map((r) => {
    r.mediaMinutos = r.totalAtrasos > 0 ? Math.round(r.totalMinutos / r.totalAtrasos) : 0;
    return r;
  });

  // Ordena resumo por maior tempo acumulado
  resumoPorServidor.sort((a, b) => b.totalMinutos - a.totalMinutos);

  // Estatísticas globais
  let totalMinutos = 0;
  let maiorAtrasoMinutos = 0;

  itens.forEach((it) => {
    totalMinutos += it.minutosAtraso;
    if (it.minutosAtraso > maiorAtrasoMinutos) {
      maiorAtrasoMinutos = it.minutosAtraso;
    }
  });

  const totalOcorrencias = itens.length;
  const totalServidoresAfetados = resumoPorServidor.length;
  const mediaMinutosPorOcorrencia =
    totalOcorrencias > 0 ? Math.round(totalMinutos / totalOcorrencias) : 0;

  const topServidor = resumoPorServidor[0];
  const servidorComMaisAtrasos = topServidor
    ? {
        nome: topServidor.funcionario.nome,
        quantidade: topServidor.totalAtrasos,
        minutos: topServidor.totalMinutos,
      }
    : null;

  return {
    itens,
    resumoPorServidor,
    estatisticas: {
      totalOcorrencias,
      totalMinutos,
      totalServidoresAfetados,
      mediaMinutosPorOcorrencia,
      maiorAtrasoMinutos,
      servidorComMaisAtrasos,
    },
  };
}

/**
 * Gera o texto formatado no formato de lista simples solicitado pelo usuário.
 */
export function gerarTextoListaSimples(
  itens: ItemAtrasoDetalhado[],
  resumos: ResumoAtrasosServidor[],
  tipoFormato: "cronologico" | "por_servidor" | "tabela_texto",
  rotuloPeriodo: string = "Ano 2026"
): string {
  const dataHoje = new Date().toLocaleDateString("pt-BR");
  const horaHoje = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  let totalMin = 0;
  itens.forEach((it) => (totalMin += it.minutosAtraso));
  const totalExtenso = formatarTempoAtrasoExtenso(totalMin);

  if (tipoFormato === "cronologico") {
    const cabecalho = [
      "================================================================================",
      "ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA",
      "SISTEMA DE GESTÃO DE PONTO & BANCO DE HORAS",
      `HISTÓRICO SIMPLES DE ATRASOS DOS SERVIDORES - ${rotuloPeriodo.toUpperCase()}`,
      `Emissão: ${dataHoje} às ${horaHoje} | Total de Ocorrências: ${itens.length} | Tempo Total Acumulado: ${totalExtenso}`,
      "================================================================================",
      "",
    ];

    if (itens.length === 0) {
      return [...cabecalho, "Nenhum atraso registrado no período selecionado.", ""].join("\n");
    }

    const linhas = itens.map((it, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const tempo = formatarTempoAtrasoExtenso(it.minutosAtraso);
      const acum = formatarTempoAtrasoExtenso(it.minutosAcumuladosAteData);
      const bm = it.funcionarioBm ? ` (BM: ${it.funcionarioBm})` : "";
      const obs = it.observacao ? ` | Motivo: ${it.observacao}` : "";
      return `${num}. ${it.funcionarioNome}${bm} - ${it.dataFormatada} (${it.diaSemana}) - Atraso: ${tempo} [Acumulado até a data: ${acum}]${obs}`;
    });

    const rodape = [
      "",
      "--------------------------------------------------------------------------------",
      `Resumo Geral: ${itens.length} ocorrência(s) registrada(s) | Total acumulado: ${totalExtenso} (${totalMin} min)`,
      "Documento oficial de controle de frequência da secretaria escolar.",
      "================================================================================",
    ];

    return [...cabecalho, ...linhas, ...rodape].join("\n");
  }

  if (tipoFormato === "por_servidor") {
    const cabecalho = [
      "================================================================================",
      "ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA",
      `HISTÓRICO CONSOLIDADO DE ATRASOS POR SERVIDOR - ${rotuloPeriodo.toUpperCase()}`,
      `Emissão: ${dataHoje} às ${horaHoje} | ${resumos.length} servidor(es) com atrasos`,
      "================================================================================",
      "",
    ];

    if (resumos.length === 0) {
      return [...cabecalho, "Nenhum servidor com atraso registrado no período.", ""].join("\n");
    }

    const blocos: string[] = [];

    resumos.forEach((res, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const totalTempo = formatarTempoAtrasoExtenso(res.totalMinutos);
      const bm = res.funcionario.bm ? ` | BM: ${res.funcionario.bm}` : "";
      const cargo = res.funcionario.cargo ? ` | Cargo: ${res.funcionario.cargo}` : "";

      const linhasServidor = [
        `${num}. ${res.funcionario.nome.toUpperCase()}${bm}${cargo}`,
        `   Tempo Total Acumulado: ${totalTempo} (${res.totalAtrasos} ocorrência(s)) | Média: ${formatarTempoAtrasoExtenso(res.mediaMinutos)}/atraso`,
        "   Detalhamento das datas:",
      ];

      res.ocorrencias.forEach((oc) => {
        const tempo = formatarTempoAtrasoExtenso(oc.minutosAtraso);
        const obs = oc.observacao ? ` - ${oc.observacao}` : "";
        linhasServidor.push(`     • ${oc.dataFormatada} (${oc.diaSemana}): ${tempo}${obs}`);
      });

      linhasServidor.push("");
      blocos.push(linhasServidor.join("\n"));
    });

    const rodape = [
      "--------------------------------------------------------------------------------",
      `Total Geral da Escola: ${resumos.length} servidores | ${itens.length} atrasos | ${totalExtenso} devidos`,
      "================================================================================",
    ];

    return [...cabecalho, ...blocos, ...rodape].join("\n");
  }

  // Formato Tabela em Texto Puro (CSV/Alinhado)
  const cabecalhoTabela = [
    "Nome;BM;Cargo;Data;Dia;Atraso (min);Atraso Formatado;Acumulado Servidor (min);Acumulado Formatado;Observação",
  ];

  const linhasCsv = itens.map((it) => {
    return [
      `"${it.funcionarioNome}"`,
      `"${it.funcionarioBm}"`,
      `"${it.funcionarioCargo}"`,
      `"${it.dataFormatada}"`,
      `"${it.diaSemana}"`,
      it.minutosAtraso,
      `"${formatarTempoAtrasoExtenso(it.minutosAtraso)}"`,
      it.minutosAcumuladosAteData,
      `"${formatarTempoAtrasoExtenso(it.minutosAcumuladosAteData)}"`,
      `"${it.observacao.replace(/"/g, '""')}"`,
    ].join(";");
  });

  return [...cabecalhoTabela, ...linhasCsv].join("\n");
}
