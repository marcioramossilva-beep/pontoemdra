import { AppState, Funcionario, EventoEscolar, Turno } from "../types";
import { addDaysUTC, formatDateBR, formatDateExtenso, getTodayISO } from "./dateUtils";
import {
  calcularAusentesDoDia,
  ProfessorAusenteDia,
  ProfessorAtrasadoDia,
} from "./ausenciasDoDiaCalculations";
import { agruparEmBlocosAfastamento } from "./periciaCalculations";

export interface DiaPrevisaoAusencia {
  dataISO: string;
  dataBR: string;
  dataExtenso: string;
  diaSemanaNome: string;
  diaSemanaCurto: string;
  diaMes: string;
  diasNoFuturo: number; // 0 para hoje, 1 para amanhã, 2 para depois de amanhã...
  ehHoje: boolean;
  ehAmanha: boolean;
  ehFinalSemana: boolean;
  eventoEscolar: EventoEscolar | null;
  professoresAusentes: ProfessorAusenteDia[];
  professoresAtrasados: ProfessorAtrasadoDia[];
  totalAusentes: number;
  totalAtestados: number;
  totalFaltasDebito: number;
  totalOutras: number;
  totalAtrasos: number;
  substituicoesPendentes: number;
  substituicoesDefinidas: number;
  porTurno: {
    manha: number;
    tarde: number;
    noite: number;
    extensao: number;
    integral: number;
    geral: number;
  };
  temAusencia: boolean;
}

export interface ServidorAusenteFuturoResumo {
  funcionario: Funcionario;
  totalDiasAusenteNoPeriodo: number;
  primeiroDiaAusente: string;
  ultimoDiaAusente: string;
  dataRetornoPrevista: string | null;
  tiposAusencia: string[];
  substitutos: string[];
  temSubstituicaoPendente: boolean;
}

export interface PrevisaoRetornoServidor {
  funcionario: Funcionario;
  dataRetornoPrevistaISO: string;
  dataRetornoPrevistaBR: string;
  diasParaRetorno: number;
  ultimoDiaAfastamentoISO: string;
  tipoAusencia: string;
  diasAfastamentoTotal: number;
  observacao: string;
}

export interface PrevisaoAusenciasFuturasResumo {
  dataBaseISO: string;
  dataInicioPrevisaoISO: string;
  dataFimPrevisaoISO: string;
  diasHorizonte: number;
  dias: DiaPrevisaoAusencia[];
  diasComAusencias: DiaPrevisaoAusencia[];
  totalDiasAnalisados: number;
  totalDiasComAusencia: number;
  totalAusenciasOcorrencias: number; // soma de ausências no período (dias-homem)
  servidoresUnicosAusentes: ServidorAusenteFuturoResumo[];
  totalServidoresDistintos: number;
  totalSubstituicoesPendentes: number;
  totalSubstituicoesDefinidas: number;
  diaPicoAusencias: DiaPrevisaoAusencia | null;
  proximosRetornos: PrevisaoRetornoServidor[];
  demandasPorTurno: {
    manha: number;
    tarde: number;
    noite: number;
    extensao: number;
    integral: number;
  };
}

/**
 * Retorna o nome curto do dia da semana (ex.: "Seg", "Ter", "Qua")
 */
function getDiaSemanaCurto(dateISO: string): string {
  if (!dateISO || !dateISO.includes("-")) return "";
  const parts = dateISO.split("-").map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const curtos = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return curtos[d.getUTCDay()] || "";
}

/**
 * Retorna o nome completo do dia da semana (ex.: "Segunda-feira")
 */
function getDiaSemanaNome(dateISO: string): string {
  if (!dateISO || !dateISO.includes("-")) return "";
  const parts = dateISO.split("-").map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const nomes = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];
  return nomes[d.getUTCDay()] || "";
}

/**
 * Verifica se a data cai em fim de semana (Sábado = 6, Domingo = 0)
 */
function isFimDeSemana(dateISO: string): boolean {
  if (!dateISO || !dateISO.includes("-")) return false;
  const parts = dateISO.split("-").map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Calcula a previsão completa de ausências futuras para os próximos N dias seguintes
 * a partir de uma data de referência (por padrão, hoje).
 */
export function calcularPrevisaoAusenciasFuturas(
  state: AppState,
  diasHorizonte: number = 7,
  dataBase?: string,
  incluirHoje: boolean = false
): PrevisaoAusenciasFuturasResumo {
  const dataBaseISO = dataBase || getTodayISO();
  const hojeISO = getTodayISO();

  // Se incluir hoje, o loop começa em 0; caso contrário, começa em 1 (amanhã)
  const offsetInicial = incluirHoje ? 0 : 1;
  const offsetFinal = incluirHoje ? diasHorizonte - 1 : diasHorizonte;

  const dataInicioPrevisaoISO = addDaysUTC(dataBaseISO, offsetInicial);
  const dataFimPrevisaoISO = addDaysUTC(dataBaseISO, offsetFinal);

  // Mapeamento de eventos escolares por data
  const eventosPorData = new Map<string, EventoEscolar>();
  if (state.eventosEscolares) {
    state.eventosEscolares.forEach((ev) => {
      if (ev.data) eventosPorData.set(ev.data, ev);
    });
  }

  const dias: DiaPrevisaoAusencia[] = [];
  const servidoresMap = new Map<string, ServidorAusenteFuturoResumo>();

  let totalAusenciasOcorrencias = 0;
  let totalSubstituicoesPendentesGeral = 0;
  let totalSubstituicoesDefinidasGeral = 0;

  const demandasPorTurno = {
    manha: 0,
    tarde: 0,
    noite: 0,
    extensao: 0,
    integral: 0,
  };

  // Itera dia a dia no horizonte futuro solicitado
  for (let offset = offsetInicial; offset <= offsetFinal; offset++) {
    const dataISO = addDaysUTC(dataBaseISO, offset);
    const resumoDia = calcularAusentesDoDia(state, dataISO);

    const parts = dataISO.split("-");
    const diaMes = parts.length === 3 ? `${parts[2]}/${parts[1]}` : dataISO;
    const ehHoje = dataISO === hojeISO;
    const ehAmanha = dataISO === addDaysUTC(hojeISO, 1);
    const ehFinalSemana = isFimDeSemana(dataISO);
    const eventoEscolar = eventosPorData.get(dataISO) || null;

    let subPendentesNoDia = 0;
    let subDefinidasNoDia = 0;

    resumoDia.professoresAusentes.forEach((p) => {
      if (p.substituto && p.substituto.trim().length > 0) {
        subDefinidasNoDia++;
      } else {
        subPendentesNoDia++;
      }

      // Consolida o resumo do servidor no período futuro
      const sId = p.funcionario.id;
      if (!servidoresMap.has(sId)) {
        servidoresMap.set(sId, {
          funcionario: p.funcionario,
          totalDiasAusenteNoPeriodo: 1,
          primeiroDiaAusente: dataISO,
          ultimoDiaAusente: dataISO,
          dataRetornoPrevista: p.dataRetornoPrevista || null,
          tiposAusencia: [p.tipoDescricao],
          substitutos: p.substituto ? [p.substituto] : [],
          temSubstituicaoPendente: !p.substituto || p.substituto.trim().length === 0,
        });
      } else {
        const item = servidoresMap.get(sId)!;
        item.totalDiasAusenteNoPeriodo++;
        item.ultimoDiaAusente = dataISO;
        if (p.dataRetornoPrevista && !item.dataRetornoPrevista) {
          item.dataRetornoPrevista = p.dataRetornoPrevista;
        }
        if (!item.tiposAusencia.includes(p.tipoDescricao)) {
          item.tiposAusencia.push(p.tipoDescricao);
        }
        if (p.substituto && !item.substitutos.includes(p.substituto)) {
          item.substitutos.push(p.substituto);
        }
        if (!p.substituto || p.substituto.trim().length === 0) {
          item.temSubstituicaoPendente = true;
        }
      }
    });

    totalAusenciasOcorrencias += resumoDia.totalAusentes;
    totalSubstituicoesPendentesGeral += subPendentesNoDia;
    totalSubstituicoesDefinidasGeral += subDefinidasNoDia;

    demandasPorTurno.manha += resumoDia.porTurno.manha;
    demandasPorTurno.tarde += resumoDia.porTurno.tarde;
    demandasPorTurno.noite += resumoDia.porTurno.noite;
    demandasPorTurno.extensao += resumoDia.porTurno.extensao;
    demandasPorTurno.integral += resumoDia.porTurno.integral;

    dias.push({
      dataISO,
      dataBR: formatDateBR(dataISO),
      dataExtenso: formatDateExtenso(dataISO),
      diaSemanaNome: getDiaSemanaNome(dataISO),
      diaSemanaCurto: getDiaSemanaCurto(dataISO),
      diaMes,
      diasNoFuturo: offset,
      ehHoje,
      ehAmanha,
      ehFinalSemana,
      eventoEscolar,
      professoresAusentes: resumoDia.professoresAusentes,
      professoresAtrasados: resumoDia.professoresAtrasados,
      totalAusentes: resumoDia.totalAusentes,
      totalAtestados: resumoDia.totalAtestados,
      totalFaltasDebito: resumoDia.totalFaltasDebito,
      totalOutras: resumoDia.totalOutras,
      totalAtrasos: resumoDia.totalAtrasos,
      substituicoesPendentes: subPendentesNoDia,
      substituicoesDefinidas: subDefinidasNoDia,
      porTurno: resumoDia.porTurno,
      temAusencia: resumoDia.totalAusentes > 0,
    });
  }

  // Identifica dias que possuem ausências
  const diasComAusencias = dias.filter((d) => d.temAusencia);

  // Identifica o dia com maior pico de ausências
  let diaPicoAusencias: DiaPrevisaoAusencia | null = null;
  diasComAusencias.forEach((d) => {
    if (!diaPicoAusencias || d.totalAusentes > diaPicoAusencias.totalAusentes) {
      diaPicoAusencias = d;
    }
  });

  // Identifica servidores que possuem data de retorno prevista durante ou logo após o período
  const proximosRetornos: PrevisaoRetornoServidor[] = [];
  const retornosProcessados = new Set<string>();

  state.funcionarios.forEach((func) => {
    if (!func.ativo) return;
    const registrosFunc = state.registros.filter(
      (r) => r.funcionarioId === func.id && !r.excluidoEm
    );
    const blocos = agruparEmBlocosAfastamento(registrosFunc, dataBaseISO);

    blocos.forEach((b) => {
      // Se o bloco termina no futuro (ou terminou muito recentemente)
      if (b.dataFim >= dataBaseISO) {
        const retISO = b.dataRetornoPrevista;
        if (retISO && !retornosProcessados.has(`${func.id}-${retISO}`)) {
          const partsBase = dataBaseISO.split("-").map(Number);
          const partsRet = retISO.split("-").map(Number);
          const dBase = new Date(Date.UTC(partsBase[0], partsBase[1] - 1, partsBase[2]));
          const dRet = new Date(Date.UTC(partsRet[0], partsRet[1] - 1, partsRet[2]));
          const diffDias = Math.round((dRet.getTime() - dBase.getTime()) / (1000 * 60 * 60 * 24));

          // Retornos nos próximos 45 dias
          if (diffDias >= 0 && diffDias <= 45) {
            proximosRetornos.push({
              funcionario: func,
              dataRetornoPrevistaISO: retISO,
              dataRetornoPrevistaBR: formatDateBR(retISO),
              diasParaRetorno: diffDias,
              ultimoDiaAfastamentoISO: b.dataFim,
              tipoAusencia: b.tipoDescricao,
              diasAfastamentoTotal: b.diasCorridos,
              observacao: b.observacao,
            });
            retornosProcessados.add(`${func.id}-${retISO}`);
          }
        }
      }
    });
  });

  // Ordena próximos retornos por proximidade da data
  proximosRetornos.sort((a, b) => a.diasParaRetorno - b.diasParaRetorno);

  // Lista consolidada de servidores únicos ausentes ordenada por quantidade de dias e nome
  const servidoresUnicosAusentes = Array.from(servidoresMap.values()).sort(
    (a, b) =>
      b.totalDiasAusenteNoPeriodo - a.totalDiasAusenteNoPeriodo ||
      a.funcionario.nome.localeCompare(b.funcionario.nome, "pt-BR")
  );

  return {
    dataBaseISO,
    dataInicioPrevisaoISO,
    dataFimPrevisaoISO,
    diasHorizonte,
    dias,
    diasComAusencias,
    totalDiasAnalisados: dias.length,
    totalDiasComAusencia: diasComAusencias.length,
    totalAusenciasOcorrencias,
    servidoresUnicosAusentes,
    totalServidoresDistintos: servidoresUnicosAusentes.length,
    totalSubstituicoesPendentes: totalSubstituicoesPendentesGeral,
    totalSubstituicoesDefinidas: totalSubstituicoesDefinidasGeral,
    diaPicoAusencias,
    proximosRetornos,
    demandasPorTurno,
  };
}
