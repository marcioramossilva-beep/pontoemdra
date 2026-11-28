import { jsPDF } from "jspdf";
import { AppState, Funcionario, Registro } from "../types";
import {
  formatDateBR,
  formatDateExtenso,
  formatMinutes,
  formatMonthYearFull,
  formatMonthName,
  getCurrentMonthKey,
  getMonthFullName,
} from "./dateUtils";
import {
  calcularEfeitoRegistro,
  calcularSaldoFuncionario,
  getJornadaEfetiva,
} from "./calculations";

// Helper para verificar se a falta é de origem TRE / Convocação Eleitoral
export function isRegistroTre(reg: Registro): boolean {
  if (reg.tipo !== "falta") return false;
  const obs = (reg.observacao || "").toLowerCase();
  return (
    obs.includes("tre") ||
    obs.includes("eleitoral") ||
    obs.includes("mesario") ||
    obs.includes("mesário") ||
    obs.includes("eleição") ||
    obs.includes("eleicao") ||
    obs.includes("justiça eleitoral") ||
    obs.includes("justica eleitoral")
  );
}

// Classificação detalhada da falta
export type CategoriaFalta = "tre" | "atestado" | "debito" | "assumida";

export function classificarFalta(reg: Registro): CategoriaFalta {
  if (isRegistroTre(reg)) return "tre";
  if (reg.abonada === true) return "atestado";
  if (reg.impactoBanco === false) return "assumida";
  return "debito";
}

export function obterRotuloFalta(cat: CategoriaFalta): string {
  switch (cat) {
    case "tre":
      return "TRE - Ausência Justificada (Folga Eleitoral)";
    case "atestado":
      return "Atestado Médico / Licença Legal";
    case "assumida":
      return "Falta Assumida (Desc. Folha / Sem débito banco)";
    case "debito":
      return "Falta Injustificada / Débito Banco";
  }
}

// Obter anos disponíveis no sistema a partir dos registros e do ano corrente
export function obterAnosDisponiveis(state: AppState): string[] {
  const anosSet = new Set<string>();
  const anoAtual = new Date().getFullYear().toString();
  anosSet.add(anoAtual);
  anosSet.add("2026");

  state.registros.forEach((r) => {
    if (r.data && r.data.length >= 4) {
      anosSet.add(r.data.slice(0, 4));
    }
  });

  return Array.from(anosSet).sort((a, b) => b.localeCompare(a));
}

// Obter os 12 meses de um determinado ano
export function obterMesesDoAno(ano: string): { key: string; label: string; mesNumero: number; nomeCurto: string }[] {
  const meses = [];
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    const key = `${ano}-${mm}`;
    meses.push({
      key,
      label: `${getMonthFullName(m)} de ${ano}`,
      mesNumero: m,
      nomeCurto: formatMonthName(key),
    });
  }
  return meses;
}

// ==========================================
// 1. RELATÓRIO INDIVIDUAL MENSAL
// ==========================================

export interface ItemRegistroIndividual {
  registro: Registro;
  dataBR: string;
  diaSemana: string;
  tipoLabel: string;
  categoriaFalta?: CategoriaFalta;
  tempoFormatado: string;
  efeitoMinutos: number;
  observacao: string;
  substituto?: string;
  impactoDescricao: string;
}

export interface RelatorioIndividualMensal {
  funcionario: Funcionario;
  monthKey: string;
  rotuloMes: string;
  jornadaDiariaMin: number;
  
  // Faltas
  totalFaltasGerais: number;
  totalFaltasDebito: number;
  totalFaltasAtestado: number;
  totalFaltasTre: number;
  totalFaltasAssumidas: number;
  
  // Atrasos e Saídas
  totalAtrasosQtd: number;
  totalAtrasosMin: number;
  totalSaidasQtd: number;
  totalSaidasMin: number;

  // Banco de Horas
  creditosMesMin: number;
  debitosMesMin: number;
  saldoMesMin: number;
  saldoAcumuladoMin: number;

  // Itens cronológicos
  registros: ItemRegistroIndividual[];
}

export function calcularRelatorioIndividualMensal(
  state: AppState,
  funcionarioId: string,
  monthKey: string
): RelatorioIndividualMensal | null {
  const funcionario = state.funcionarios.find((f) => f.id === funcionarioId);
  if (!funcionario) return null;

  const jornadaDiariaMin = getJornadaEfetiva(funcionario, state.meta.jornadaPadraoMin);

  // Registros do mês
  const registrosMes = state.registros
    .filter((r) => r.funcionarioId === funcionarioId && !r.excluidoEm && r.data.startsWith(monthKey))
    .sort((a, b) => a.data.localeCompare(b.data));

  let totalFaltasDebito = 0;
  let totalFaltasAtestado = 0;
  let totalFaltasTre = 0;
  let totalFaltasAssumidas = 0;

  let totalAtrasosQtd = 0;
  let totalAtrasosMin = 0;
  let totalSaidasQtd = 0;
  let totalSaidasMin = 0;

  let creditosMesMin = 0;
  let debitosMesMin = 0;
  let saldoMesMin = 0;

  const registrosFormatados: ItemRegistroIndividual[] = [];

  for (const reg of registrosMes) {
    const efeito = calcularEfeitoRegistro(reg, funcionario, state.meta.jornadaPadraoMin);
    saldoMesMin += efeito;
    if (efeito > 0) creditosMesMin += efeito;
    if (efeito < 0) debitosMesMin += Math.abs(efeito);

    let tipoLabel = "";
    let catFalta: CategoriaFalta | undefined;
    let tempoFormatado = "—";
    let impactoDescricao = "Sem impacto no saldo";

    if (reg.tipo === "falta") {
      catFalta = classificarFalta(reg);
      if (catFalta === "tre") {
        totalFaltasTre++;
        tipoLabel = "Falta Justificada (TRE)";
        impactoDescricao = "Abonada por Lei Eleitoral (0 min)";
      } else if (catFalta === "atestado") {
        totalFaltasAtestado++;
        tipoLabel = "Falta Abonada (Atestado)";
        impactoDescricao = "Abonada por Atestado/Laudo (0 min)";
      } else if (catFalta === "assumida") {
        totalFaltasAssumidas++;
        tipoLabel = "Falta Assumida (Desc. Folha)";
        impactoDescricao = "Desconto em Folha (sem débito)";
      } else {
        totalFaltasDebito++;
        tipoLabel = "Falta com Débito";
        const minutosDebito = reg.minutos && reg.minutos > 0 ? reg.minutos : jornadaDiariaMin;
        tempoFormatado = `${minutosDebito} min`;
        impactoDescricao = `Débito de -${minutosDebito} min no banco`;
      }
    } else if (reg.tipo === "atraso") {
      totalAtrasosQtd++;
      const m = reg.minutos || 0;
      totalAtrasosMin += m;
      tipoLabel = "Atraso na Entrada";
      tempoFormatado = `${m} min`;
      impactoDescricao = `Débito de -${m} min`;
    } else if (reg.tipo === "saida_antecipada") {
      totalSaidasQtd++;
      const m = reg.minutos || 0;
      totalSaidasMin += m;
      tipoLabel = "Saída Antecipada";
      tempoFormatado = `${m} min`;
      impactoDescricao = `Débito de -${m} min`;
    } else if (reg.tipo === "negociacao_credito") {
      const m = reg.minutos || 0;
      tipoLabel = "Crédito / Hora Extra";
      tempoFormatado = `+${m} min`;
      impactoDescricao = `Crédito de +${m} min`;
    } else if (reg.tipo === "negociacao_debito") {
      const m = reg.minutos || 0;
      tipoLabel = "Compensação de Folga / Débito";
      tempoFormatado = `-${m} min`;
      impactoDescricao = `Débito de -${m} min`;
    } else if (reg.tipo === "ajuste") {
      const m = reg.minutos || 0;
      tipoLabel = "Ajuste de Saldo";
      tempoFormatado = m >= 0 ? `+${m} min` : `${m} min`;
      impactoDescricao = m >= 0 ? `Crédito de +${m} min` : `Débito de ${m} min`;
    }

    // Dia da semana em UTC
    let diaSemana = "";
    if (reg.data && reg.data.includes("-")) {
      const [y, m, d] = reg.data.split("-").map(Number);
      const dataUtc = new Date(Date.UTC(y, m - 1, d));
      const dias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
      diaSemana = dias[dataUtc.getUTCDay()] || "";
    }

    registrosFormatados.push({
      registro: reg,
      dataBR: formatDateBR(reg.data),
      diaSemana,
      tipoLabel,
      categoriaFalta: catFalta,
      tempoFormatado,
      efeitoMinutos: efeito,
      observacao: reg.observacao || "Sem observações registradas",
      substituto: reg.substituto,
      impactoDescricao,
    });
  }

  const saldoAcumuladoMin = calcularSaldoFuncionario(funcionarioId, state);

  return {
    funcionario,
    monthKey,
    rotuloMes: formatMonthYearFull(monthKey),
    jornadaDiariaMin,
    totalFaltasGerais: totalFaltasDebito + totalFaltasAtestado + totalFaltasTre + totalFaltasAssumidas,
    totalFaltasDebito,
    totalFaltasAtestado,
    totalFaltasTre,
    totalFaltasAssumidas,
    totalAtrasosQtd,
    totalAtrasosMin,
    totalSaidasQtd,
    totalSaidasMin,
    creditosMesMin,
    debitosMesMin,
    saldoMesMin,
    saldoAcumuladoMin,
    registros: registrosFormatados,
  };
}

// ==========================================
// 2. RELATÓRIO INDIVIDUAL ANUAL
// ==========================================

export interface MesResumoIndividualAnual {
  monthKey: string;
  rotuloMes: string;
  nomeCurto: string;
  mesNumero: number;
  faltasDebito: number;
  faltasAtestado: number;
  faltasTre: number;
  faltasAssumidas: number;
  totalAusencias: number;
  atrasosQtd: number;
  atrasosMin: number;
  saidasQtd: number;
  saidasMin: number;
  creditosMin: number;
  debitosMin: number;
  saldoMesMin: number;
  saldoAcumuladoAteMes: number;
  temMovimentacao: boolean;
}

export interface RelatorioIndividualAnual {
  funcionario: Funcionario;
  ano: string;
  rotuloAno: string;
  jornadaDiariaMin: number;

  // Totais Consolidados do Ano
  totalFaltasDebitoAno: number;
  totalFaltasAtestadoAno: number;
  totalFaltasTreAno: number;
  totalFaltasAssumidasAno: number;
  totalAusenciasAno: number;

  totalAtrasosQtdAno: number;
  totalAtrasosMinAno: number;
  totalSaidasQtdAno: number;
  totalSaidasMinAno: number;

  totalCreditosAnoMin: number;
  totalDebitosAnoMin: number;
  saldoAnoMin: number;
  saldoAcumuladoGeralMin: number;

  // Discriminado mês a mês (Jan a Dez)
  meses: MesResumoIndividualAnual[];

  // Todos os registros do ano
  todosRegistrosAno: ItemRegistroIndividual[];
}

export function calcularRelatorioIndividualAnual(
  state: AppState,
  funcionarioId: string,
  ano: string
): RelatorioIndividualAnual | null {
  const funcionario = state.funcionarios.find((f) => f.id === funcionarioId);
  if (!funcionario) return null;

  const jornadaDiariaMin = getJornadaEfetiva(funcionario, state.meta.jornadaPadraoMin);
  const mesesInfo = obterMesesDoAno(ano);

  let totalFaltasDebitoAno = 0;
  let totalFaltasAtestadoAno = 0;
  let totalFaltasTreAno = 0;
  let totalFaltasAssumidasAno = 0;

  let totalAtrasosQtdAno = 0;
  let totalAtrasosMinAno = 0;
  let totalSaidasQtdAno = 0;
  let totalSaidasMinAno = 0;

  let totalCreditosAnoMin = 0;
  let totalDebitosAnoMin = 0;
  let saldoAnoMin = 0;

  const mesesResumo: MesResumoIndividualAnual[] = [];
  const todosRegistrosAno: ItemRegistroIndividual[] = [];

  // Ordena os registros do servidor por data para calcular o saldo acumulado progressivo
  const todosRegistrosServidor = state.registros
    .filter((r) => r.funcionarioId === funcionarioId && !r.excluidoEm)
    .sort((a, b) => a.data.localeCompare(b.data));

  for (const mInfo of mesesInfo) {
    const relMensal = calcularRelatorioIndividualMensal(state, funcionarioId, mInfo.key);
    if (!relMensal) continue;

    totalFaltasDebitoAno += relMensal.totalFaltasDebito;
    totalFaltasAtestadoAno += relMensal.totalFaltasAtestado;
    totalFaltasTreAno += relMensal.totalFaltasTre;
    totalFaltasAssumidasAno += relMensal.totalFaltasAssumidas;

    totalAtrasosQtdAno += relMensal.totalAtrasosQtd;
    totalAtrasosMinAno += relMensal.totalAtrasosMin;
    totalSaidasQtdAno += relMensal.totalSaidasQtd;
    totalSaidasMinAno += relMensal.totalSaidasMin;

    totalCreditosAnoMin += relMensal.creditosMesMin;
    totalDebitosAnoMin += relMensal.debitosMesMin;
    saldoAnoMin += relMensal.saldoMesMin;

    // Acumulado até o final deste mês
    const registrosAteMes = todosRegistrosServidor.filter((r) => r.data <= `${mInfo.key}-31`);
    const saldoAcumuladoAteMes = registrosAteMes.reduce(
      (tot, reg) => tot + calcularEfeitoRegistro(reg, funcionario, state.meta.jornadaPadraoMin),
      0
    );

    const temMovimentacao =
      relMensal.registros.length > 0 ||
      relMensal.totalFaltasGerais > 0 ||
      relMensal.totalAtrasosQtd > 0 ||
      relMensal.saldoMesMin !== 0;

    mesesResumo.push({
      monthKey: mInfo.key,
      rotuloMes: mInfo.label,
      nomeCurto: mInfo.nomeCurto,
      mesNumero: mInfo.mesNumero,
      faltasDebito: relMensal.totalFaltasDebito,
      faltasAtestado: relMensal.totalFaltasAtestado,
      faltasTre: relMensal.totalFaltasTre,
      faltasAssumidas: relMensal.totalFaltasAssumidas,
      totalAusencias: relMensal.totalFaltasGerais,
      atrasosQtd: relMensal.totalAtrasosQtd,
      atrasosMin: relMensal.totalAtrasosMin,
      saidasQtd: relMensal.totalSaidasQtd,
      saidasMin: relMensal.totalSaidasMin,
      creditosMin: relMensal.creditosMesMin,
      debitosMin: relMensal.debitosMesMin,
      saldoMesMin: relMensal.saldoMesMin,
      saldoAcumuladoAteMes,
      temMovimentacao,
    });

    todosRegistrosAno.push(...relMensal.registros);
  }

  const saldoAcumuladoGeralMin = calcularSaldoFuncionario(funcionarioId, state);

  return {
    funcionario,
    ano,
    rotuloAno: `Exercício Anual de ${ano}`,
    jornadaDiariaMin,
    totalFaltasDebitoAno,
    totalFaltasAtestadoAno,
    totalFaltasTreAno,
    totalFaltasAssumidasAno,
    totalAusenciasAno: totalFaltasDebitoAno + totalFaltasAtestadoAno + totalFaltasTreAno + totalFaltasAssumidasAno,
    totalAtrasosQtdAno,
    totalAtrasosMinAno,
    totalSaidasQtdAno,
    totalSaidasMinAno,
    totalCreditosAnoMin,
    totalDebitosAnoMin,
    saldoAnoMin,
    saldoAcumuladoGeralMin,
    meses: mesesResumo,
    todosRegistrosAno,
  };
}

// ==========================================
// 3. RELATÓRIO COLETIVO MENSAL
// ==========================================

export interface ServidorResumoColetivoMensal {
  funcionario: Funcionario;
  faltasDebito: number;
  faltasAtestado: number;
  faltasTre: number;
  faltasAssumidas: number;
  totalAusencias: number;
  atrasosQtd: number;
  atrasosMin: number;
  saidasQtd: number;
  saidasMin: number;
  creditosMesMin: number;
  debitosMesMin: number;
  saldoMesMin: number;
  saldoAcumuladoMin: number;
  temOcorrenciaNoMes: boolean;
  status: "em_dia" | "credito" | "devedor" | "alerta";
}

export interface ResumoTurnoColetivo {
  turno: string;
  totalServidores: number;
  totalFaltas: number;
  totalAtrasosMin: number;
  saldoTotalMin: number;
}

export interface RelatorioColetivoMensal {
  monthKey: string;
  rotuloMes: string;
  totalServidores: number;
  servidoresComOcorrencia: number;

  // Totais Escolares
  escolaFaltasDebito: number;
  escolaFaltasAtestado: number;
  escolaFaltasTre: number;
  escolaFaltasAssumidas: number;
  escolaTotalAusencias: number;

  escolaAtrasosQtd: number;
  escolaAtrasosMin: number;
  escolaSaidasQtd: number;
  escolaSaidasMin: number;

  escolaCreditosMin: number;
  escolaDebitosMin: number;
  escolaSaldoMesLiquidoMin: number;
  escolaSaldoAcumuladoLiquidoMin: number;

  // Distribuição por Turnos
  turnos: ResumoTurnoColetivo[];

  // Linhas por Servidor
  servidores: ServidorResumoColetivoMensal[];
}

export function calcularRelatorioColetivoMensal(
  state: AppState,
  monthKey: string,
  filtroTurno?: string,
  apenasComOcorrencia?: boolean
): RelatorioColetivoMensal {
  let funcionarios = state.funcionarios.filter((f) => f.ativo);

  if (filtroTurno && filtroTurno !== "todos") {
    funcionarios = funcionarios.filter((f) => (f.turno || "").toLowerCase() === filtroTurno.toLowerCase());
  }

  let escolaFaltasDebito = 0;
  let escolaFaltasAtestado = 0;
  let escolaFaltasTre = 0;
  let escolaFaltasAssumidas = 0;

  let escolaAtrasosQtd = 0;
  let escolaAtrasosMin = 0;
  let escolaSaidasQtd = 0;
  let escolaSaidasMin = 0;

  let escolaCreditosMin = 0;
  let escolaDebitosMin = 0;
  let escolaSaldoMesLiquidoMin = 0;
  let escolaSaldoAcumuladoLiquidoMin = 0;

  const mapaTurnos = new Map<string, ResumoTurnoColetivo>();
  const turnosPadrao = ["Manhã", "Tarde", "Noite", "Integral", "Extensão"];
  turnosPadrao.forEach((t) => {
    mapaTurnos.set(t, {
      turno: t,
      totalServidores: 0,
      totalFaltas: 0,
      totalAtrasosMin: 0,
      saldoTotalMin: 0,
    });
  });

  const servidoresResumo: ServidorResumoColetivoMensal[] = [];

  for (const func of funcionarios) {
    const relInd = calcularRelatorioIndividualMensal(state, func.id, monthKey);
    if (!relInd) continue;

    const turnoNome = func.turno || "Não Definido";
    if (!mapaTurnos.has(turnoNome)) {
      mapaTurnos.set(turnoNome, {
        turno: turnoNome,
        totalServidores: 0,
        totalFaltas: 0,
        totalAtrasosMin: 0,
        saldoTotalMin: 0,
      });
    }
    const tStat = mapaTurnos.get(turnoNome)!;
    tStat.totalServidores++;
    tStat.totalFaltas += relInd.totalFaltasGerais;
    tStat.totalAtrasosMin += relInd.totalAtrasosMin;
    tStat.saldoTotalMin += relInd.saldoMesMin;

    escolaFaltasDebito += relInd.totalFaltasDebito;
    escolaFaltasAtestado += relInd.totalFaltasAtestado;
    escolaFaltasTre += relInd.totalFaltasTre;
    escolaFaltasAssumidas += relInd.totalFaltasAssumidas;

    escolaAtrasosQtd += relInd.totalAtrasosQtd;
    escolaAtrasosMin += relInd.totalAtrasosMin;
    escolaSaidasQtd += relInd.totalSaidasQtd;
    escolaSaidasMin += relInd.totalSaidasMin;

    escolaCreditosMin += relInd.creditosMesMin;
    escolaDebitosMin += relInd.debitosMesMin;
    escolaSaldoMesLiquidoMin += relInd.saldoMesMin;
    escolaSaldoAcumuladoLiquidoMin += relInd.saldoAcumuladoMin;

    const temOcorrencia =
      relInd.totalFaltasGerais > 0 ||
      relInd.totalAtrasosQtd > 0 ||
      relInd.totalSaidasQtd > 0 ||
      relInd.creditosMesMin > 0 ||
      relInd.debitosMesMin > 0;

    let status: "em_dia" | "credito" | "devedor" | "alerta" = "em_dia";
    const jornada = getJornadaEfetiva(func, state.meta.jornadaPadraoMin);
    if (relInd.saldoMesMin <= -jornada || relInd.totalFaltasDebito >= 3 || relInd.totalAtrasosQtd >= 3) {
      status = "alerta";
    } else if (relInd.saldoMesMin < 0) {
      status = "devedor";
    } else if (relInd.saldoMesMin > 0) {
      status = "credito";
    }

    servidoresResumo.push({
      funcionario: func,
      faltasDebito: relInd.totalFaltasDebito,
      faltasAtestado: relInd.totalFaltasAtestado,
      faltasTre: relInd.totalFaltasTre,
      faltasAssumidas: relInd.totalFaltasAssumidas,
      totalAusencias: relInd.totalFaltasGerais,
      atrasosQtd: relInd.totalAtrasosQtd,
      atrasosMin: relInd.totalAtrasosMin,
      saidasQtd: relInd.totalSaidasQtd,
      saidasMin: relInd.totalSaidasMin,
      creditosMesMin: relInd.creditosMesMin,
      debitosMesMin: relInd.debitosMesMin,
      saldoMesMin: relInd.saldoMesMin,
      saldoAcumuladoMin: relInd.saldoAcumuladoMin,
      temOcorrenciaNoMes: temOcorrencia,
      status,
    });
  }

  let servidoresFiltrados = servidoresResumo;
  if (apenasComOcorrencia) {
    servidoresFiltrados = servidoresFiltrados.filter((s) => s.temOcorrenciaNoMes);
  }

  return {
    monthKey,
    rotuloMes: formatMonthYearFull(monthKey),
    totalServidores: funcionarios.length,
    servidoresComOcorrencia: servidoresResumo.filter((s) => s.temOcorrenciaNoMes).length,
    escolaFaltasDebito,
    escolaFaltasAtestado,
    escolaFaltasTre,
    escolaFaltasAssumidas,
    escolaTotalAusencias: escolaFaltasDebito + escolaFaltasAtestado + escolaFaltasTre + escolaFaltasAssumidas,
    escolaAtrasosQtd,
    escolaAtrasosMin,
    escolaSaidasQtd,
    escolaSaidasMin,
    escolaCreditosMin,
    escolaDebitosMin,
    escolaSaldoMesLiquidoMin,
    escolaSaldoAcumuladoLiquidoMin,
    turnos: Array.from(mapaTurnos.values()).filter((t) => t.totalServidores > 0),
    servidores: servidoresFiltrados,
  };
}

// ==========================================
// 4. RELATÓRIO COLETIVO ANUAL
// ==========================================

export interface MesColetivoAnual {
  monthKey: string;
  rotuloMes: string;
  nomeCurto: string;
  mesNumero: number;
  totalAusencias: number;
  faltasDebito: number;
  faltasAtestado: number;
  faltasTre: number;
  faltasAssumidas: number;
  atrasosMin: number;
  creditosMin: number;
  debitosMin: number;
  saldoEscolaMesMin: number;
}

export interface ServidorResumoColetivoAnual {
  funcionario: Funcionario;
  faltasDebitoAno: number;
  faltasAtestadoAno: number;
  faltasTreAno: number;
  faltasAssumidasAno: number;
  totalAusenciasAno: number;
  atrasosQtdAno: number;
  atrasosMinAno: number;
  creditosAnoMin: number;
  debitosAnoMin: number;
  saldoAnoMin: number;
  saldoAcumuladoTotalMin: number;
  temOcorrenciasAno: boolean;
}

export interface RelatorioColetivoAnual {
  ano: string;
  rotuloAno: string;
  totalServidores: number;
  servidoresComOcorrenciaAno: number;

  // Totais Anuais Escolares
  escolaFaltasDebitoAno: number;
  escolaFaltasAtestadoAno: number;
  escolaFaltasTreAno: number;
  escolaFaltasAssumidasAno: number;
  escolaTotalAusenciasAno: number;

  escolaAtrasosMinAno: number;
  escolaCreditosAnoMin: number;
  escolaDebitosAnoMin: number;
  escolaSaldoAnoLiquidoMin: number;
  escolaSaldoAcumuladoTotalMin: number;

  // Discriminação dos 12 meses da escola
  meses: MesColetivoAnual[];

  // Tabela Consolidada de Servidores
  servidores: ServidorResumoColetivoAnual[];
}

export function calcularRelatorioColetivoAnual(
  state: AppState,
  ano: string,
  filtroTurno?: string,
  apenasComOcorrencia?: boolean
): RelatorioColetivoAnual {
  let funcionarios = state.funcionarios.filter((f) => f.ativo);

  if (filtroTurno && filtroTurno !== "todos") {
    funcionarios = funcionarios.filter((f) => (f.turno || "").toLowerCase() === filtroTurno.toLowerCase());
  }

  const mesesInfo = obterMesesDoAno(ano);
  const mesesColetivos: MesColetivoAnual[] = [];

  let escolaFaltasDebitoAno = 0;
  let escolaFaltasAtestadoAno = 0;
  let escolaFaltasTreAno = 0;
  let escolaFaltasAssumidasAno = 0;

  let escolaAtrasosMinAno = 0;
  let escolaCreditosAnoMin = 0;
  let escolaDebitosAnoMin = 0;
  let escolaSaldoAnoLiquidoMin = 0;
  let escolaSaldoAcumuladoTotalMin = 0;

  // 1. Calcula os totais de cada um dos 12 meses para a escola
  for (const mInfo of mesesInfo) {
    const relMes = calcularRelatorioColetivoMensal(state, mInfo.key, filtroTurno, false);
    mesesColetivos.push({
      monthKey: mInfo.key,
      rotuloMes: mInfo.label,
      nomeCurto: mInfo.nomeCurto,
      mesNumero: mInfo.mesNumero,
      totalAusencias: relMes.escolaTotalAusencias,
      faltasDebito: relMes.escolaFaltasDebito,
      faltasAtestado: relMes.escolaFaltasAtestado,
      faltasTre: relMes.escolaFaltasTre,
      faltasAssumidas: relMes.escolaFaltasAssumidas,
      atrasosMin: relMes.escolaAtrasosMin,
      creditosMin: relMes.escolaCreditosMin,
      debitosMin: relMes.escolaDebitosMin,
      saldoEscolaMesMin: relMes.escolaSaldoMesLiquidoMin,
    });

    escolaFaltasDebitoAno += relMes.escolaFaltasDebito;
    escolaFaltasAtestadoAno += relMes.escolaFaltasAtestado;
    escolaFaltasTreAno += relMes.escolaFaltasTre;
    escolaFaltasAssumidasAno += relMes.escolaFaltasAssumidas;
    escolaAtrasosMinAno += relMes.escolaAtrasosMin;
    escolaCreditosAnoMin += relMes.escolaCreditosMin;
    escolaDebitosAnoMin += relMes.escolaDebitosMin;
    escolaSaldoAnoLiquidoMin += relMes.escolaSaldoMesLiquidoMin;
  }

  // 2. Calcula para cada servidor o consolidado anual
  const servidoresResumo: ServidorResumoColetivoAnual[] = [];

  for (const func of funcionarios) {
    const relIndAnual = calcularRelatorioIndividualAnual(state, func.id, ano);
    if (!relIndAnual) continue;

    const temOcorrencias =
      relIndAnual.totalAusenciasAno > 0 ||
      relIndAnual.totalAtrasosQtdAno > 0 ||
      relIndAnual.totalCreditosAnoMin > 0 ||
      relIndAnual.saldoAnoMin !== 0;

    servidoresResumo.push({
      funcionario: func,
      faltasDebitoAno: relIndAnual.totalFaltasDebitoAno,
      faltasAtestadoAno: relIndAnual.totalFaltasAtestadoAno,
      faltasTreAno: relIndAnual.totalFaltasTreAno,
      faltasAssumidasAno: relIndAnual.totalFaltasAssumidasAno,
      totalAusenciasAno: relIndAnual.totalAusenciasAno,
      atrasosQtdAno: relIndAnual.totalAtrasosQtdAno,
      atrasosMinAno: relIndAnual.totalAtrasosMinAno,
      creditosAnoMin: relIndAnual.totalCreditosAnoMin,
      debitosAnoMin: relIndAnual.totalDebitosAnoMin,
      saldoAnoMin: relIndAnual.saldoAnoMin,
      saldoAcumuladoTotalMin: relIndAnual.saldoAcumuladoGeralMin,
      temOcorrenciasAno: temOcorrencias,
    });

    escolaSaldoAcumuladoTotalMin += relIndAnual.saldoAcumuladoGeralMin;
  }

  let servidoresFiltrados = servidoresResumo;
  if (apenasComOcorrencia) {
    servidoresFiltrados = servidoresFiltrados.filter((s) => s.temOcorrenciasAno);
  }

  return {
    ano,
    rotuloAno: `Exercício Anual de ${ano}`,
    totalServidores: funcionarios.length,
    servidoresComOcorrenciaAno: servidoresResumo.filter((s) => s.temOcorrenciasAno).length,
    escolaFaltasDebitoAno,
    escolaFaltasAtestadoAno,
    escolaFaltasTreAno,
    escolaFaltasAssumidasAno,
    escolaTotalAusenciasAno: escolaFaltasDebitoAno + escolaFaltasAtestadoAno + escolaFaltasTreAno + escolaFaltasAssumidasAno,
    escolaAtrasosMinAno,
    escolaCreditosAnoMin,
    escolaDebitosAnoMin,
    escolaSaldoAnoLiquidoMin,
    escolaSaldoAcumuladoTotalMin,
    meses: mesesColetivos,
    servidores: servidoresFiltrados,
  };
}

// ==========================================
// EXPORTAÇÃO CSV (Excel UTF-8 BOM com ;)
// ==========================================

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function gerarCsvIndividualMensal(rel: RelatorioIndividualMensal): string {
  const f = rel.funcionario;
  const linhas: string[] = [];

  linhas.push(`RELATÓRIO INDIVIDUAL MENSAL - BANCO DE HORAS E FREQUÊNCIA`);
  linhas.push(`ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA`);
  linhas.push(`Servidor;${f.nome};BM;${f.bm || "—"};Cargo;${f.cargo || "—"};Turno;${f.turno || "—"}`);
  linhas.push(`Mês de Referência;${rel.rotuloMes};Jornada Diária;${rel.jornadaDiariaMin} min;Saldo do Mês;${formatMinutes(rel.saldoMesMin)};Saldo Acumulado;${formatMinutes(rel.saldoAcumuladoMin)}`);
  linhas.push(`Faltas Débito;${rel.totalFaltasDebito};Atestados Médicos;${rel.totalFaltasAtestado};Faltas TRE (Eleitoral);${rel.totalFaltasTre};Faltas Assumidas;${rel.totalFaltasAssumidas};Atrasos;${rel.totalAtrasosQtd} (${rel.totalAtrasosMin} min);Créditos;${rel.creditosMesMin} min`);
  linhas.push(``);
  linhas.push(`Data;Dia da Semana;Tipo de Ocorrência;Tempo / Minutos;Efeito no Saldo (min);Substituto Designado;Observações`);

  if (rel.registros.length === 0) {
    linhas.push(`—;—;Sem ocorrências ou registros no mês selecionado;—;0;—;Tudo em dia`);
  } else {
    for (const r of rel.registros) {
      linhas.push(
        `"${r.dataBR}";"${r.diaSemana}";"${r.tipoLabel}";"${r.tempoFormatado}";${r.efeitoMinutos};"${r.substituto || "—"}";"${r.observacao.replace(/"/g, '""')}"`
      );
    }
  }

  return linhas.join("\r\n");
}

export function gerarCsvIndividualAnual(rel: RelatorioIndividualAnual): string {
  const f = rel.funcionario;
  const linhas: string[] = [];

  linhas.push(`RELATÓRIO INDIVIDUAL ANUAL CONSOLIDADO`);
  linhas.push(`ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA`);
  linhas.push(`Servidor;${f.nome};BM;${f.bm || "—"};Cargo;${f.cargo || "—"};Turno;${f.turno || "—"}`);
  linhas.push(`Exercício;${rel.ano};Saldo do Ano;${formatMinutes(rel.saldoAnoMin)};Saldo Acumulado Total;${formatMinutes(rel.saldoAcumuladoGeralMin)}`);
  linhas.push(``);
  linhas.push(`Mês;Faltas Débito;Atestados Médicos;Faltas TRE (Eleitoral);Faltas Assumidas;Total Ausências;Atrasos (min);Créditos (+ min);Débitos (- min);Saldo do Mês;Saldo Acumulado no Mês`);

  for (const m of rel.meses) {
    linhas.push(
      `"${m.rotuloMes}";${m.faltasDebito};${m.faltasAtestado};${m.faltasTre};${m.faltasAssumidas};${m.totalAusencias};${m.atrasosMin};${m.creditosMin};${m.debitosMin};"${formatMinutes(m.saldoMesMin)}";"${formatMinutes(m.saldoAcumuladoAteMes)}"`
    );
  }

  linhas.push(
    `"TOTAL ANUAL";${rel.totalFaltasDebitoAno};${rel.totalFaltasAtestadoAno};${rel.totalFaltasTreAno};${rel.totalFaltasAssumidasAno};${rel.totalAusenciasAno};${rel.totalAtrasosMinAno};${rel.totalCreditosAnoMin};${rel.totalDebitosAnoMin};"${formatMinutes(rel.saldoAnoMin)}";"${formatMinutes(rel.saldoAcumuladoGeralMin)}"`
  );

  return linhas.join("\r\n");
}

export function gerarCsvColetivoMensal(rel: RelatorioColetivoMensal): string {
  const linhas: string[] = [];

  linhas.push(`RELATÓRIO COLETIVO MENSAL DA ESCOLA`);
  linhas.push(`ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA`);
  linhas.push(`Mês de Referência;${rel.rotuloMes};Total de Servidores;${rel.totalServidores};Com Apontamentos;${rel.servidoresComOcorrencia}`);
  linhas.push(`Saldo Líquido Escolar do Mês;${formatMinutes(rel.escolaSaldoMesLiquidoMin)};Faltas Escolares Débito;${rel.escolaFaltasDebito};Atestados Escolares;${rel.escolaFaltasAtestado};Faltas TRE Escolares;${rel.escolaFaltasTre};Atrasos Escolares;${rel.escolaAtrasosMin} min`);
  linhas.push(``);
  linhas.push(`BM;Nome do Servidor;Cargo;Turno;Faltas Débito;Atestados;Faltas TRE;Faltas Assumidas;Atrasos (min);Créditos (min);Débitos (min);Saldo do Mês;Saldo Acumulado;Status`);

  for (const s of rel.servidores) {
    linhas.push(
      `"${s.funcionario.bm || ""}";"${s.funcionario.nome}";"${s.funcionario.cargo || ""}";"${s.funcionario.turno || ""}";${s.faltasDebito};${s.faltasAtestado};${s.faltasTre};${s.faltasAssumidas};${s.atrasosMin};${s.creditosMesMin};${s.debitosMesMin};"${formatMinutes(s.saldoMesMin)}";"${formatMinutes(s.saldoAcumuladoMin)}";"${s.status.toUpperCase()}"`
    );
  }

  return linhas.join("\r\n");
}

export function gerarCsvColetivoAnual(rel: RelatorioColetivoAnual): string {
  const linhas: string[] = [];

  linhas.push(`RELATÓRIO COLETIVO ANUAL CONSOLIDADO`);
  linhas.push(`ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA`);
  linhas.push(`Exercício Anual;${rel.ano};Total de Servidores;${rel.totalServidores};Com Apontamentos no Ano;${rel.servidoresComOcorrenciaAno}`);
  linhas.push(`Saldo Líquido Escolar do Ano;${formatMinutes(rel.escolaSaldoAnoLiquidoMin)};Faltas Ano Débito;${rel.escolaFaltasDebitoAno};Atestados Ano;${rel.escolaFaltasAtestadoAno};Faltas TRE Ano;${rel.escolaFaltasTreAno};Atrasos Totais Ano;${rel.escolaAtrasosMinAno} min`);
  linhas.push(``);
  linhas.push(`BM;Nome do Servidor;Cargo;Turno;Faltas Débito Ano;Atestados Ano;Faltas TRE Ano;Faltas Assumidas Ano;Total Ausências Ano;Atrasos Ano (min);Créditos Ano (min);Saldo do Ano;Saldo Acumulado`);

  for (const s of rel.servidores) {
    linhas.push(
      `"${s.funcionario.bm || ""}";"${s.funcionario.nome}";"${s.funcionario.cargo || ""}";"${s.funcionario.turno || ""}";${s.faltasDebitoAno};${s.faltasAtestadoAno};${s.faltasTreAno};${s.faltasAssumidasAno};${s.totalAusenciasAno};${s.atrasosMinAno};${s.creditosAnoMin};"${formatMinutes(s.saldoAnoMin)}";"${formatMinutes(s.saldoAcumuladoTotalMin)}"`
    );
  }

  return linhas.join("\r\n");
}

// ==========================================
// EXPORTAÇÃO DE TEXTO PURO (WhatsApp / Memorando)
// ==========================================

export function gerarTextoIndividualMensal(rel: RelatorioIndividualMensal): string {
  const f = rel.funcionario;
  const t: string[] = [];

  t.push(`📋 *ESPELHO DE PONTO / BANCO DE HORAS - EMDRA*`);
  t.push(`📅 *Mês de Referência:* ${rel.rotuloMes}`);
  t.push(`👤 *Servidor(a):* ${f.nome} ${f.bm ? `(BM: ${f.bm})` : ""}`);
  t.push(`💼 *Cargo:* ${f.cargo || "Não informado"} | *Turno:* ${f.turno || "Não informado"}`);
  t.push(`⏱️ *Jornada Padrão:* ${rel.jornadaDiariaMin} min (${rel.jornadaDiariaMin / 60}h/dia)`);
  t.push(`----------------------------------------`);
  t.push(`📊 *RESUMO DO MÊS:*`);
  t.push(`• Faltas c/ Débito no Banco: ${rel.totalFaltasDebito}`);
  t.push(`• Atestados Médicos / Licenças: ${rel.totalFaltasAtestado}`);
  t.push(`• TRE - Ausência Justificada: ${rel.totalFaltasTre}`);
  if (rel.totalFaltasAssumidas > 0) {
    t.push(`• Faltas Assumidas (Desc. Folha): ${rel.totalFaltasAssumidas}`);
  }
  t.push(`• Ocorrências de Atraso: ${rel.totalAtrasosQtd} (${rel.totalAtrasosMin} min)`);
  t.push(`• Horas Extras / Créditos: +${rel.creditosMesMin} min`);
  t.push(`• *Saldo Líquido do Mês:* ${formatMinutes(rel.saldoMesMin)}`);
  t.push(`• *Saldo Geral Acumulado:* ${formatMinutes(rel.saldoAcumuladoMin)}`);
  t.push(`----------------------------------------`);
  t.push(`📝 *DISCRIMINAÇÃO DOS REGISTROS:*`);

  if (rel.registros.length === 0) {
    t.push(`✅ Nenhuma ocorrência ou débito registrado neste mês. Tudo em dia!`);
  } else {
    rel.registros.forEach((r, idx) => {
      t.push(
        `${idx + 1}. ${r.dataBR} (${r.diaSemana}) - *${r.tipoLabel}* [${r.tempoFormatado}]` +
          (r.substituto ? ` | Substituto: ${r.substituto}` : "") +
          ` | Obs: ${r.observacao}`
      );
    });
  }

  t.push(`----------------------------------------`);
  t.push(`Emitido via Sistema EMDRA em ${new Date().toLocaleDateString("pt-BR")}.`);
  return t.join("\n");
}

export function gerarTextoIndividualAnual(rel: RelatorioIndividualAnual): string {
  const f = rel.funcionario;
  const t: string[] = [];

  t.push(`📊 *BALANÇO ANUAL DE FREQUÊNCIA - EMDRA*`);
  t.push(`📆 *Exercício:* ${rel.ano}`);
  t.push(`👤 *Servidor(a):* ${f.nome} ${f.bm ? `(BM: ${f.bm})` : ""}`);
  t.push(`💼 *Cargo:* ${f.cargo || "Não informado"} | *Turno:* ${f.turno || "Não informado"}`);
  t.push(`----------------------------------------`);
  t.push(`📈 *TOTAIS CONSOLIDADOS DO ANO:*`);
  t.push(`• Total de Ausências: ${rel.totalAusenciasAno}`);
  t.push(`  - Faltas Débito: ${rel.totalFaltasDebitoAno}`);
  t.push(`  - Atestados Médicos: ${rel.totalFaltasAtestadoAno}`);
  t.push(`  - Folgas TRE (Eleitoral): ${rel.totalFaltasTreAno}`);
  t.push(`• Atrasos Totais: ${rel.totalAtrasosMinAno} min (${rel.totalAtrasosQtdAno} ocorrências)`);
  t.push(`• Créditos Concedidos: +${rel.totalCreditosAnoMin} min`);
  t.push(`• *Saldo do Ano:* ${formatMinutes(rel.saldoAnoMin)}`);
  t.push(`• *Saldo Geral Acumulado:* ${formatMinutes(rel.saldoAcumuladoGeralMin)}`);
  t.push(`----------------------------------------`);
  t.push(`📅 *EVOLUÇÃO MÊS A MÊS:*`);

  for (const m of rel.meses) {
    if (m.temMovimentacao) {
      t.push(
        `• ${m.nomeCurto}: Faltas: ${m.totalAusencias} (TRE: ${m.faltasTre}, Atest.: ${m.faltasAtestado}, Déb.: ${m.faltasDebito}) | Atrasos: ${m.atrasosMin}m | Saldo Mês: ${formatMinutes(m.saldoMesMin)} | Acumulado: ${formatMinutes(m.saldoAcumuladoAteMes)}`
      );
    }
  }

  t.push(`----------------------------------------`);
  t.push(`Emitido via Sistema EMDRA em ${new Date().toLocaleDateString("pt-BR")}.`);
  return t.join("\n");
}

export function gerarTextoColetivoMensal(rel: RelatorioColetivoMensal): string {
  const t: string[] = [];

  t.push(`🏫 *RELATÓRIO COLETIVO MENSAL DA ESCOLA - EMDRA*`);
  t.push(`📅 *Mês de Referência:* ${rel.rotuloMes}`);
  t.push(`👥 *Total de Servidores:* ${rel.totalServidores} (${rel.servidoresComOcorrencia} com ocorrências)`);
  t.push(`----------------------------------------`);
  t.push(`📊 *INDICADORES GERAIS DA ESCOLA:*`);
  t.push(`• Ausências Totais na Escola: ${rel.escolaTotalAusencias}`);
  t.push(`  - Faltas c/ Débito no Banco: ${rel.escolaFaltasDebito}`);
  t.push(`  - Atestados Médicos: ${rel.escolaFaltasAtestado}`);
  t.push(`  - Folgas TRE (Justiça Eleitoral): ${rel.escolaFaltasTre}`);
  if (rel.escolaFaltasAssumidas > 0) {
    t.push(`  - Faltas Assumidas: ${rel.escolaFaltasAssumidas}`);
  }
  t.push(`• Tempo Total de Atrasos na Escola: ${rel.escolaAtrasosMin} min`);
  t.push(`• Créditos Escolares Atribuídos: +${rel.escolaCreditosMin} min`);
  t.push(`• *Saldo Líquido Coletivo do Mês:* ${formatMinutes(rel.escolaSaldoMesLiquidoMin)}`);
  t.push(`• *Saldo Líquido Acumulado Geral:* ${formatMinutes(rel.escolaSaldoAcumuladoLiquidoMin)}`);
  t.push(`----------------------------------------`);
  t.push(`📋 *SERVIDORES COM OCORRÊNCIAS NO MÊS:*`);

  const comOcorrencia = rel.servidores.filter((s) => s.temOcorrenciaNoMes);
  if (comOcorrencia.length === 0) {
    t.push(`✅ Nenhum servidor com apontamentos de falta ou débito no mês!`);
  } else {
    comOcorrencia.forEach((s) => {
      t.push(
        `• ${s.funcionario.nome} (${s.funcionario.turno || "—"}): Faltas: ${s.totalAusencias} (TRE: ${s.faltasTre}, Atest: ${s.faltasAtestado}, Déb: ${s.faltasDebito}) | Atrasos: ${s.atrasosMin}m | Saldo Mês: ${formatMinutes(s.saldoMesMin)}`
      );
    });
  }

  t.push(`----------------------------------------`);
  t.push(`Emitido via Sistema EMDRA em ${new Date().toLocaleDateString("pt-BR")}.`);
  return t.join("\n");
}

export function gerarTextoColetivoAnual(rel: RelatorioColetivoAnual): string {
  const t: string[] = [];

  t.push(`🏛️ *RELATÓRIO COLETIVO ANUAL DA ESCOLA - EMDRA*`);
  t.push(`📆 *Exercício Anual:* ${rel.ano}`);
  t.push(`👥 *Total de Servidores:* ${rel.totalServidores}`);
  t.push(`----------------------------------------`);
  t.push(`📈 *TOTAIS DA ESCOLA NO ANO:*`);
  t.push(`• Total de Ausências no Ano: ${rel.escolaTotalAusenciasAno}`);
  t.push(`  - Faltas c/ Débito: ${rel.escolaFaltasDebitoAno}`);
  t.push(`  - Atestados Médicos: ${rel.escolaFaltasAtestadoAno}`);
  t.push(`  - Folgas TRE (Eleitoral): ${rel.escolaFaltasTreAno}`);
  t.push(`• Horas Perdidas em Atrasos: ${rel.escolaAtrasosMinAno} min`);
  t.push(`• Créditos Concedidos na Escola: +${rel.escolaCreditosAnoMin} min`);
  t.push(`• *Saldo Líquido Escolar do Ano:* ${formatMinutes(rel.escolaSaldoAnoLiquidoMin)}`);
  t.push(`----------------------------------------`);
  t.push(`📅 *EVOLUÇÃO DOS MESES NO ANO:*`);

  rel.meses.forEach((m) => {
    t.push(
      `• ${m.nomeCurto}: Ausências: ${m.totalAusencias} (TRE: ${m.faltasTre}, Atest: ${m.faltasAtestado}, Déb: ${m.faltasDebito}) | Atrasos: ${m.atrasosMin}m | Saldo: ${formatMinutes(m.saldoEscolaMesMin)}`
    );
  });

  t.push(`----------------------------------------`);
  t.push(`Emitido via Sistema EMDRA em ${new Date().toLocaleDateString("pt-BR")}.`);
  return t.join("\n");
}

// ==========================================
// EXPORTAÇÃO NATIVA PDF COM JSPDF
// ==========================================

export function exportarPdfIndividualMensal(rel: RelatorioIndividualMensal): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  // Header EMDRA
  doc.setFillColor(36, 68, 38);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA", margin, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("ESPELHO DE PONTO E BANCO DE HORAS • RELATÓRIO INDIVIDUAL MENSAL", margin, 16);

  doc.setFontSize(8);
  doc.text(`Referência: ${rel.rotuloMes} | Emitido em: ${new Date().toLocaleDateString("pt-BR")}`, margin, 21);

  let y = 32;

  // Dados do Servidor
  doc.setDrawColor(200, 210, 195);
  doc.setFillColor(248, 250, 246);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 20, 2, 2, "FD");

  doc.setTextColor(40, 50, 35);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`Servidor: ${rel.funcionario.nome}`, margin + 4, y + 6);
  doc.text(`BM: ${rel.funcionario.bm || "—"}`, margin + 110, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Cargo: ${rel.funcionario.cargo || "—"} | Turno: ${rel.funcionario.turno || "—"}`, margin + 4, y + 12);
  doc.text(`Jornada Padrão: ${rel.jornadaDiariaMin} min (${rel.jornadaDiariaMin / 60}h/dia)`, margin + 110, y + 12);

  doc.setFont("helvetica", "bold");
  doc.text(`Saldo do Mês: ${formatMinutes(rel.saldoMesMin)}`, margin + 4, y + 17);
  doc.text(`Saldo Geral Acumulado: ${formatMinutes(rel.saldoAcumuladoMin)}`, margin + 110, y + 17);

  y += 25;

  // Resumo de métricas
  doc.setFontSize(8.5);
  doc.setTextColor(50, 60, 45);
  doc.text("Resumo das Ocorrências no Mês:", margin, y);
  y += 4;

  doc.setFillColor(240, 243, 237);
  doc.rect(margin, y, pageWidth - margin * 2, 10, "F");
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Faltas Débito: ${rel.totalFaltasDebito} | Atestados: ${rel.totalFaltasAtestado} | TRE (Eleitoral): ${rel.totalFaltasTre} | Atrasos: ${rel.totalAtrasosQtd} (${rel.totalAtrasosMin} min) | Créditos: +${rel.creditosMesMin} min`,
    margin + 3,
    y + 6
  );

  y += 15;

  // Tabela de Apontamentos
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(40, 50, 35);
  doc.text("Discriminação Diária dos Registros:", margin, y);
  y += 4;

  // Cabeçalho da tabela
  doc.setFillColor(230, 236, 225);
  doc.rect(margin, y, pageWidth - margin * 2, 6, "F");
  doc.setFontSize(7);
  doc.text("Data", margin + 2, y + 4);
  doc.text("Tipo de Ocorrência", margin + 24, y + 4);
  doc.text("Tempo", margin + 74, y + 4);
  doc.text("Efeito", margin + 92, y + 4);
  doc.text("Observação / Justificativa", margin + 112, y + 4);

  y += 7;
  doc.setFont("helvetica", "normal");

  if (rel.registros.length === 0) {
    doc.text("Nenhuma ocorrência registrada no mês. Frequência 100% regular.", margin + 2, y + 4);
    y += 10;
  } else {
    for (const r of rel.registros) {
      if (y > 255) {
        doc.addPage();
        y = 20;
      }
      doc.text(`${r.dataBR} (${r.diaSemana.slice(0, 3)})`, margin + 2, y + 3);
      doc.text(r.tipoLabel.slice(0, 28), margin + 24, y + 3);
      doc.text(r.tempoFormatado, margin + 74, y + 3);
      doc.text(`${r.efeitoMinutos >= 0 ? "+" : ""}${r.efeitoMinutos} min`, margin + 92, y + 3);
      const obsCurta = (r.observacao || "—").slice(0, 48);
      doc.text(obsCurta, margin + 112, y + 3);

      doc.setDrawColor(230, 230, 230);
      doc.line(margin, y + 5, pageWidth - margin, y + 5);
      y += 6;
    }
  }

  // Linhas para Assinatura no rodapé da página
  const rodapeY = Math.max(y + 25, 260);
  doc.setFontSize(7.5);
  doc.setDrawColor(120, 130, 115);
  doc.line(margin + 10, rodapeY, margin + 80, rodapeY);
  doc.line(margin + 100, rodapeY, margin + 170, rodapeY);

  doc.text("Assinatura do(a) Servidor(a)", margin + 22, rodapeY + 4);
  doc.text("Assinatura da Direção / Chefia", margin + 110, rodapeY + 4);

  doc.save(`espelho_mensal_${rel.funcionario.nome.replace(/\s+/g, "_")}_${rel.monthKey}.pdf`);
}

export function exportarPdfColetivoMensal(rel: RelatorioColetivoMensal): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;

  // Header EMDRA
  doc.setFillColor(36, 68, 38);
  doc.rect(0, 0, pageWidth, 22, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA", margin, 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `RELATÓRIO COLETIVO MENSAL DA ESCOLA • Mês: ${rel.rotuloMes} | Total Servidores: ${rel.totalServidores} | Emitido em: ${new Date().toLocaleDateString("pt-BR")}`,
    margin,
    16
  );

  let y = 28;

  // Tabela Coletiva
  doc.setFillColor(235, 240, 230);
  doc.rect(margin, y, pageWidth - margin * 2, 7, "F");
  doc.setTextColor(30, 40, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);

  doc.text("BM", margin + 2, y + 4.5);
  doc.text("Nome do Servidor", margin + 22, y + 4.5);
  doc.text("Cargo / Turno", margin + 85, y + 4.5);
  doc.text("Faltas Déb.", margin + 145, y + 4.5);
  doc.text("Atestados", margin + 165, y + 4.5);
  doc.text("TRE (Eleit.)", margin + 185, y + 4.5);
  doc.text("Atrasos (min)", margin + 208, y + 4.5);
  doc.text("Saldo Mês", margin + 233, y + 4.5);
  doc.text("Saldo Acumulado", margin + 255, y + 4.5);

  y += 8;
  doc.setFont("helvetica", "normal");

  for (const s of rel.servidores) {
    if (y > 190) {
      doc.addPage();
      y = 15;
    }
    doc.text(s.funcionario.bm || "—", margin + 2, y + 3.5);
    doc.text(s.funcionario.nome.slice(0, 36), margin + 22, y + 3.5);
    doc.text(`${(s.funcionario.cargo || "—").slice(0, 16)} • ${s.funcionario.turno || "—"}`, margin + 85, y + 3.5);
    doc.text(String(s.faltasDebito), margin + 148, y + 3.5);
    doc.text(String(s.faltasAtestado), margin + 168, y + 3.5);
    doc.text(String(s.faltasTre), margin + 188, y + 3.5);
    doc.text(`${s.atrasosMin}m (${s.atrasosQtd})`, margin + 208, y + 3.5);
    doc.text(formatMinutes(s.saldoMesMin), margin + 233, y + 3.5);
    doc.text(formatMinutes(s.saldoAcumuladoMin), margin + 255, y + 3.5);

    doc.setDrawColor(235, 235, 235);
    doc.line(margin, y + 5, pageWidth - margin, y + 5);
    y += 6;
  }

  doc.save(`relatorio_coletivo_emdra_${rel.monthKey}.pdf`);
}

export function exportarPdfIndividualAnual(rel: RelatorioIndividualAnual): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  // Header EMDRA
  doc.setFillColor(36, 68, 38);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA", margin, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("BALANÇO ANUAL CONSOLIDADO • RELATÓRIO INDIVIDUAL", margin, 16);

  doc.setFontSize(8);
  doc.text(`Exercício: ${rel.ano} | Emitido em: ${new Date().toLocaleDateString("pt-BR")}`, margin, 21);

  let y = 32;

  // Dados do Servidor
  doc.setDrawColor(200, 210, 195);
  doc.setFillColor(248, 250, 246);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 20, 2, 2, "FD");

  doc.setTextColor(40, 50, 35);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`Servidor: ${rel.funcionario.nome}`, margin + 4, y + 6);
  doc.text(`BM: ${rel.funcionario.bm || "—"}`, margin + 110, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Cargo: ${rel.funcionario.cargo || "—"} | Turno: ${rel.funcionario.turno || "—"}`, margin + 4, y + 12);
  doc.text(`Jornada Padrão: ${rel.jornadaDiariaMin} min (${rel.jornadaDiariaMin / 60}h/dia)`, margin + 110, y + 12);

  doc.setFont("helvetica", "bold");
  doc.text(`Saldo do Exercício (${rel.ano}): ${formatMinutes(rel.saldoAnoMin)}`, margin + 4, y + 17);
  doc.text(`Saldo Acumulado Geral: ${formatMinutes(rel.saldoAcumuladoGeralMin)}`, margin + 110, y + 17);

  y += 26;

  // Tabela Mês a Mês
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(40, 50, 35);
  doc.text("Evolução Mês a Mês do Ano:", margin, y);
  y += 4;

  doc.setFillColor(230, 236, 225);
  doc.rect(margin, y, pageWidth - margin * 2, 6, "F");
  doc.setFontSize(7);
  doc.text("Mês", margin + 2, y + 4);
  doc.text("Faltas Déb.", margin + 30, y + 4);
  doc.text("Atestados", margin + 52, y + 4);
  doc.text("TRE (Eleit.)", margin + 74, y + 4);
  doc.text("Atrasos", margin + 98, y + 4);
  doc.text("Créditos", margin + 120, y + 4);
  doc.text("Saldo Mês", margin + 142, y + 4);
  doc.text("Saldo Acumulado", margin + 164, y + 4);

  y += 7;
  doc.setFont("helvetica", "normal");

  for (const m of rel.meses) {
    doc.text(m.nomeCurto, margin + 2, y + 3.5);
    doc.text(String(m.faltasDebito), margin + 32, y + 3.5);
    doc.text(String(m.faltasAtestado), margin + 54, y + 3.5);
    doc.text(String(m.faltasTre), margin + 76, y + 3.5);
    doc.text(`${m.atrasosMin} min`, margin + 98, y + 3.5);
    doc.text(`+${m.creditosMin}m`, margin + 120, y + 3.5);
    doc.text(formatMinutes(m.saldoMesMin), margin + 142, y + 3.5);
    doc.text(formatMinutes(m.saldoAcumuladoAteMes), margin + 164, y + 3.5);

    doc.setDrawColor(235, 235, 235);
    doc.line(margin, y + 5, pageWidth - margin, y + 5);
    y += 6;
  }

  // Linha de Totais Anuais
  doc.setFillColor(240, 245, 235);
  doc.rect(margin, y, pageWidth - margin * 2, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.text("TOTAL DO ANO", margin + 2, y + 4.5);
  doc.text(String(rel.totalFaltasDebitoAno), margin + 32, y + 4.5);
  doc.text(String(rel.totalFaltasAtestadoAno), margin + 54, y + 4.5);
  doc.text(String(rel.totalFaltasTreAno), margin + 76, y + 4.5);
  doc.text(`${rel.totalAtrasosMinAno}m`, margin + 98, y + 4.5);
  doc.text(`+${rel.totalCreditosAnoMin}m`, margin + 120, y + 4.5);
  doc.text(formatMinutes(rel.saldoAnoMin), margin + 142, y + 4.5);
  doc.text(formatMinutes(rel.saldoAcumuladoGeralMin), margin + 164, y + 4.5);

  y += 18;

  // Assinaturas
  const rodapeY = Math.max(y + 20, 260);
  doc.setFontSize(7.5);
  doc.setDrawColor(120, 130, 115);
  doc.line(margin + 10, rodapeY, margin + 80, rodapeY);
  doc.line(margin + 100, rodapeY, margin + 170, rodapeY);

  doc.text("Assinatura do(a) Servidor(a)", margin + 22, rodapeY + 4);
  doc.text("Assinatura da Direção / Chefia", margin + 110, rodapeY + 4);

  doc.save(`relatorio_anual_${rel.funcionario.nome.replace(/\s+/g, "_")}_${rel.ano}.pdf`);
}

export function exportarPdfColetivoAnual(rel: RelatorioColetivoAnual): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;

  // Header EMDRA
  doc.setFillColor(36, 68, 38);
  doc.rect(0, 0, pageWidth, 22, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA", margin, 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `RELATÓRIO COLETIVO ANUAL DA ESCOLA • Exercício: ${rel.ano} | Total Servidores: ${rel.totalServidores} | Emitido em: ${new Date().toLocaleDateString("pt-BR")}`,
    margin,
    16
  );

  let y = 28;

  // Tabela Coletiva Anual
  doc.setFillColor(235, 240, 230);
  doc.rect(margin, y, pageWidth - margin * 2, 7, "F");
  doc.setTextColor(30, 40, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);

  doc.text("BM", margin + 2, y + 4.5);
  doc.text("Nome do Servidor", margin + 22, y + 4.5);
  doc.text("Cargo / Turno", margin + 85, y + 4.5);
  doc.text("Faltas Déb.", margin + 145, y + 4.5);
  doc.text("Atestados", margin + 165, y + 4.5);
  doc.text("TRE (Eleit.)", margin + 185, y + 4.5);
  doc.text("Atrasos (min)", margin + 208, y + 4.5);
  doc.text("Saldo Ano", margin + 233, y + 4.5);
  doc.text("Saldo Acumulado", margin + 255, y + 4.5);

  y += 8;
  doc.setFont("helvetica", "normal");

  for (const s of rel.servidores) {
    if (y > 190) {
      doc.addPage();
      y = 15;
    }
    doc.text(s.funcionario.bm || "—", margin + 2, y + 3.5);
    doc.text(s.funcionario.nome.slice(0, 36), margin + 22, y + 3.5);
    doc.text(`${(s.funcionario.cargo || "—").slice(0, 16)} • ${s.funcionario.turno || "—"}`, margin + 85, y + 3.5);
    doc.text(String(s.faltasDebitoAno), margin + 148, y + 3.5);
    doc.text(String(s.faltasAtestadoAno), margin + 168, y + 3.5);
    doc.text(String(s.faltasTreAno), margin + 188, y + 3.5);
    doc.text(`${s.atrasosMinAno}m`, margin + 208, y + 3.5);
    doc.text(formatMinutes(s.saldoAnoMin), margin + 233, y + 3.5);
    doc.text(formatMinutes(s.saldoAcumuladoTotalMin), margin + 255, y + 3.5);

    doc.setDrawColor(235, 235, 235);
    doc.line(margin, y + 5, pageWidth - margin, y + 5);
    y += 6;
  }

  doc.save(`relatorio_coletivo_anual_emdra_${rel.ano}.pdf`);
}
