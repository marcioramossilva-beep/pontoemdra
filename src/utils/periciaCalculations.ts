import { AppState, Funcionario, Registro } from "../types";
import { addDaysUTC, formatDateBR, getTodayISO } from "./dateUtils";

export interface AfastamentoBloco {
  id: string;
  dataInicio: string; // AAAA-MM-DD
  dataFim: string; // AAAA-MM-DD
  diasCorridos: number;
  observacao: string;
  codigoGeser: string; // "0516" | "0538" | "Outro"
  tipoDescricao: string; // "Licença Médica GESER" | "Dispensada de Perícia" | "Atestado Médico"
  substituto?: string;
  dataRetornoPrevista: string; // AAAA-MM-DD
  emCurso: boolean; // Se a data de hoje está entre dataInicio e dataFim
  registrosIds: string[];
}

export type StatusPericia = "critico_pericia" | "atencao" | "regular";

export interface ServidorPericiaSummary {
  funcionario: Funcionario;
  totalDiasAno: number; // Dias de atestado no ano selecionado
  totalDiasPeriodo: number; // Dias no filtro ativo (mês ou ano)
  totalAtestados: number; // Quantidade de blocos / ocorrências
  statusPericia: StatusPericia;
  codigoGeserSugerido: "0516" | "0538";
  diasParaLimitePericia: number; // Quantos dias faltam para 16 (ou excedente se < 0)
  emAfastamentoHoje: boolean;
  ultimoAfastamento: AfastamentoBloco | null;
  dataRetornoMaisRecente: string | null;
  blocosAfastamento: AfastamentoBloco[];
}

export interface EstatisticasPericia {
  anoSelecionado: number;
  totalServidoresComAfastamento: number;
  totalCriticosPericia: number; // > 15 dias
  totalEmAtencao: number; // 8 a 15 dias
  totalRegulares: number; // <= 7 dias
  totalServidoresEmRepousoHoje: number;
  totalDiasAfastamentoGeral: number;
  mediaDiasPorServidor: number;
  servidores: ServidorPericiaSummary[];
}

/**
 * Normaliza o motivo para identificar se é um atestado/licença médica abonada
 */
export function isRegistroAfastamentoSaude(reg: Registro): boolean {
  if (reg.excluidoEm) return false;
  if (reg.tipo === "falta" && reg.abonada === true) return true;

  // Checagem de segurança em observação
  const obs = (reg.observacao || "").toLowerCase();
  if (
    obs.includes("atestado") ||
    obs.includes("licença médica") ||
    obs.includes("licenca medica") ||
    obs.includes("geser") ||
    obs.includes("médico") ||
    obs.includes("medico") ||
    obs.includes("dispensada da perícia") ||
    obs.includes("dispensada da pericia")
  ) {
    return true;
  }
  return false;
}

/**
 * Detecta o código GESER oficial a partir da observação do registro
 */
export function extrairCodigoGeser(obs: string): { codigo: string; descricao: string } {
  const norm = (obs || "").toLowerCase();
  if (norm.includes("0516") || norm.includes("licença médica geser") || norm.includes("licenca medica geser")) {
    return { codigo: "0516", descricao: "0516 - Licença Médica GESER (Perícia)" };
  }
  if (norm.includes("0538") || norm.includes("dispensada da perícia") || norm.includes("dispensada da pericia")) {
    return { codigo: "0538", descricao: "0538 - Licença Médica Dispensada de Perícia" };
  }
  if (norm.includes("eleitoral") || norm.includes("0520")) {
    return { codigo: "0520", descricao: "0520 - Folga Serviço Eleitoral" };
  }
  if (norm.includes("luto") || norm.includes("gala") || norm.includes("casamento")) {
    return { codigo: "LEGAL", descricao: "Licença Legal Estatutária" };
  }
  return { codigo: "0538", descricao: "Atestado Médico / Licença Saúde" };
}

/**
 * Calcula a data de retorno prevista (dia útil seguinte ou próximo dia)
 */
function calcularDataRetorno(dataFim: string): string {
  if (!dataFim || !dataFim.includes("-")) return dataFim;
  const parts = dataFim.split("-").map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() + 1);

  // Se cair em sábado (6), pula para segunda (dia + 2)
  // Se cair em domingo (0), pula para segunda (dia + 1)
  const diaSemana = d.getUTCDay();
  if (diaSemana === 6) {
    d.setUTCDate(d.getUTCDate() + 2);
  } else if (diaSemana === 0) {
    d.setUTCDate(d.getUTCDate() + 1);
  }

  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const diaStr = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${diaStr}`;
}

/**
 * Agrupa registros diários de um funcionário em blocos contínuos de afastamento
 */
export function agruparEmBlocosAfastamento(
  registrosFunc: Registro[],
  hojeISO: string = getTodayISO()
): AfastamentoBloco[] {
  const atestados = registrosFunc
    .filter(isRegistroAfastamentoSaude)
    .sort((a, b) => a.data.localeCompare(b.data));

  if (atestados.length === 0) return [];

  const blocos: AfastamentoBloco[] = [];
  let blocoAtual: {
    inicio: string;
    fim: string;
    datas: string[];
    obsList: string[];
    substituto?: string;
    ids: string[];
  } | null = null;

  for (const reg of atestados) {
    const dataReg = reg.data;
    if (!blocoAtual) {
      blocoAtual = {
        inicio: dataReg,
        fim: dataReg,
        datas: [dataReg],
        obsList: [reg.observacao],
        substituto: reg.substituto,
        ids: [reg.id],
      };
      continue;
    }

    // Calcula a diferença em dias entre o fim do bloco atual e a data atual
    const partesFim = blocoAtual.fim.split("-").map(Number);
    const partesCur = dataReg.split("-").map(Number);
    const dFim = new Date(Date.UTC(partesFim[0], partesFim[1] - 1, partesFim[2]));
    const dCur = new Date(Date.UTC(partesCur[0], partesCur[1] - 1, partesCur[2]));
    const diffDias = Math.round((dCur.getTime() - dFim.getTime()) / (1000 * 60 * 60 * 24));

    // Se for dia seguinte ou se cair fim de semana intermediário (diff <= 3 para sexta->segunda)
    const ehConsecutivo = diffDias === 1 || (diffDias <= 3 && dFim.getUTCDay() === 5 && dCur.getUTCDay() === 1);

    if (ehConsecutivo) {
      blocoAtual.fim = dataReg;
      if (!blocoAtual.datas.includes(dataReg)) blocoAtual.datas.push(dataReg);
      blocoAtual.obsList.push(reg.observacao);
      blocoAtual.ids.push(reg.id);
    } else {
      // Fecha o bloco anterior
      const infoGeser = extrairCodigoGeser(blocoAtual.obsList[0] || "");
      const emCurso = hojeISO >= blocoAtual.inicio && hojeISO <= blocoAtual.fim;
      blocos.push({
        id: `bloco-${blocoAtual.inicio}-${blocoAtual.fim}`,
        dataInicio: blocoAtual.inicio,
        dataFim: blocoAtual.fim,
        diasCorridos: blocoAtual.datas.length,
        observacao: blocoAtual.obsList.find((o) => o && !o.includes("dia ")) || blocoAtual.obsList[0] || "Atestado médico",
        codigoGeser: infoGeser.codigo,
        tipoDescricao: infoGeser.descricao,
        substituto: blocoAtual.substituto,
        dataRetornoPrevista: calcularDataRetorno(blocoAtual.fim),
        emCurso,
        registrosIds: blocoAtual.ids,
      });

      // Inicia novo bloco
      blocoAtual = {
        inicio: dataReg,
        fim: dataReg,
        datas: [dataReg],
        obsList: [reg.observacao],
        substituto: reg.substituto,
        ids: [reg.id],
      };
    }
  }

  // Fecha o último bloco pendente
  if (blocoAtual) {
    const infoGeser = extrairCodigoGeser(blocoAtual.obsList[0] || "");
    const emCurso = hojeISO >= blocoAtual.inicio && hojeISO <= blocoAtual.fim;
    blocos.push({
      id: `bloco-${blocoAtual.inicio}-${blocoAtual.fim}`,
      dataInicio: blocoAtual.inicio,
      dataFim: blocoAtual.fim,
      diasCorridos: blocoAtual.datas.length,
      observacao: blocoAtual.obsList.find((o) => o && !o.includes("dia ")) || blocoAtual.obsList[0] || "Atestado médico",
      codigoGeser: infoGeser.codigo,
      tipoDescricao: infoGeser.descricao,
      dataRetornoPrevista: calcularDataRetorno(blocoAtual.fim),
      substituto: blocoAtual.substituto,
      emCurso,
      registrosIds: blocoAtual.ids,
    });
  }

  return blocos;
}

/**
 * Executa o cálculo consolidado de todos os servidores para a Tabela de Perícia Médica
 */
export function calcularTabelaPericiaMedica(
  state: AppState,
  anoFiltro: number = 2026,
  mesFiltro?: string | null // "2026-08" ou null para ano inteiro
): EstatisticasPericia {
  const hojeISO = getTodayISO();
  const funcionariosAtivos = state.funcionarios; // inclui todos que têm cadastro

  const servidoresSummaries: ServidorPericiaSummary[] = [];

  let totalDiasAfastamentoGeral = 0;
  let totalCriticos = 0;
  let totalAtencao = 0;
  let totalRegulares = 0;
  let totalEmRepousoHoje = 0;

  for (const func of funcionariosAtivos) {
    const registrosFunc = state.registros.filter((r) => r.funcionarioId === func.id && !r.excluidoEm);
    const blocos = agruparEmBlocosAfastamento(registrosFunc, hojeISO);

    // Filtra dias no ano
    const blocosAno = blocos.filter((b) => b.dataInicio.startsWith(String(anoFiltro)));
    const totalDiasAno = blocosAno.reduce((acc, b) => acc + b.diasCorridos, 0);

    // Filtra dias no período (se houver filtro de mês)
    let totalDiasPeriodo = totalDiasAno;
    if (mesFiltro) {
      const blocosMes = blocos.filter((b) => b.dataInicio.startsWith(mesFiltro) || b.dataFim.startsWith(mesFiltro));
      totalDiasPeriodo = blocosMes.reduce((acc, b) => acc + b.diasCorridos, 0);
    }

    // Se o funcionário não tem nenhum atestado no ano e nem no período, pula da listagem
    if (totalDiasAno === 0 && totalDiasPeriodo === 0) continue;

    // Classificação de Perícia Médica
    // Regra oficial GESER / Municipal: > 15 dias acumulados exige perícia médica oficial
    let statusPericia: StatusPericia = "regular";
    let codigoSugerido: "0516" | "0538" = "0538";

    if (totalDiasAno > 15) {
      statusPericia = "critico_pericia";
      codigoSugerido = "0516";
      totalCriticos++;
    } else if (totalDiasAno >= 8) {
      statusPericia = "atencao";
      codigoSugerido = "0538";
      totalAtencao++;
    } else {
      statusPericia = "regular";
      codigoSugerido = "0538";
      totalRegulares++;
    }

    const ultimoAfastamento = blocos.length > 0 ? blocos[blocos.length - 1] : null;
    const emAfastamentoHoje = blocos.some((b) => b.emCurso);
    if (emAfastamentoHoje) {
      totalEmRepousoHoje++;
    }

    const diasParaLimitePericia = 16 - totalDiasAno;

    totalDiasAfastamentoGeral += totalDiasAno;

    servidoresSummaries.push({
      funcionario: func,
      totalDiasAno,
      totalDiasPeriodo,
      totalAtestados: blocos.length,
      statusPericia,
      codigoGeserSugerido: codigoSugerido,
      diasParaLimitePericia,
      emAfastamentoHoje,
      ultimoAfastamento,
      dataRetornoMaisRecente: ultimoAfastamento ? ultimoAfastamento.dataRetornoPrevista : null,
      blocosAfastamento: blocos.sort((a, b) => b.dataInicio.localeCompare(a.dataInicio)), // mais recentes primeiro
    });
  }

  // Ordenação prioritária:
  // 1. Críticos de perícia (> 15 dias) primeiro
  // 2. Servidores em atenção (8 a 15 dias)
  // 3. Maior quantidade de dias de atestado acumulado
  servidoresSummaries.sort((a, b) => {
    const prioridadeStatus: Record<StatusPericia, number> = {
      critico_pericia: 3,
      atencao: 2,
      regular: 1,
    };
    if (prioridadeStatus[b.statusPericia] !== prioridadeStatus[a.statusPericia]) {
      return prioridadeStatus[b.statusPericia] - prioridadeStatus[a.statusPericia];
    }
    return b.totalDiasAno - a.totalDiasAno;
  });

  const totalServidoresComAfastamento = servidoresSummaries.length;
  const mediaDiasPorServidor =
    totalServidoresComAfastamento > 0
      ? Number((totalDiasAfastamentoGeral / totalServidoresComAfastamento).toFixed(1))
      : 0;

  return {
    anoSelecionado: anoFiltro,
    totalServidoresComAfastamento,
    totalCriticosPericia: totalCriticos,
    totalEmAtencao: totalAtencao,
    totalRegulares,
    totalServidoresEmRepousoHoje: totalEmRepousoHoje,
    totalDiasAfastamentoGeral,
    mediaDiasPorServidor,
    servidores: servidoresSummaries,
  };
}
