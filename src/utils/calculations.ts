import { AppState, Funcionario, Registro, AlertaFuncionario, TipoRegistro } from "../types";
import { getCurrentMonthKey, formatMonthName, formatMonthYearFull } from "./dateUtils";

export type TipoFiltroPeriodo = "todos" | "mes" | "ano";

export interface FiltroPeriodo {
  tipo: TipoFiltroPeriodo;
  valor: string; // ex: "2026-09" para mes, "2026" para ano, "todos" para todos
}

export interface ConsolidadoMesAno {
  monthKey: string; // "2026-09"
  year: number; // 2026
  month: number; // 9
  label: string; // "Setembro de 2026"
  labelCurto: string; // "Set/26"
  totalAusencias: number; // faltas abonadas (atestados) + faltas não abonadas
  totalAtestados: number; // faltas abonadas (laudo/médico)
  totalFaltas: number; // faltas com débito no banco
  totalFaltasAssumidas: number; // faltas assumidas (desconto em folha, sem débito no banco)
  totalAtrasos: number;
  totalSaidas: number;
  totalCompensacoes: number;
  debitoMin: number;
  creditoMin: number;
  saldoMin: number;
  servidoresComAusencia: number;
  servidoresComAtestado: number;
  servidoresComFalta: number;
}

export interface ConsolidadoAno {
  year: number;
  label: string; // "Ano 2026"
  totalAusencias: number;
  totalAtestados: number;
  totalFaltas: number;
  totalAtrasos: number;
  totalSaidas: number;
  debitoMin: number;
  creditoMin: number;
  saldoMin: number;
  meses: ConsolidadoMesAno[];
}

/**
 * Calcula a jornada efetiva diária de um funcionário em minutos.
 */
export function getJornadaEfetiva(funcionario: Funcionario, jornadaPadraoMin: number): number {
  return funcionario.jornadaMin && funcionario.jornadaMin > 0
    ? funcionario.jornadaMin
    : (jornadaPadraoMin || 240);
}

/**
 * Calcula o efeito de um único registro no saldo (em minutos).
 * Positivo = a favor do funcionário (crédito)
 * Negativo = funcionário deve à escola (débito)
 * Zero = sem impacto (ex: falta abonada)
 */
export function calcularEfeitoRegistro(
  registro: Registro,
  funcionario: Funcionario,
  jornadaPadraoMin: number
): number {
  if (registro.excluidoEm) return 0;

  const minutos = registro.minutos !== null && registro.minutos !== undefined ? Number(registro.minutos) : null;
  const jornada = getJornadaEfetiva(funcionario, jornadaPadraoMin);

  switch (registro.tipo) {
    case "atraso":
      return -(minutos && minutos > 0 ? minutos : 0);

    case "saida_antecipada":
      return -(minutos && minutos > 0 ? minutos : 0);

    case "falta":
      if (registro.abonada === true) {
        return 0; // falta abonada não gera débito nem crédito
      }
      // Se explicitamente marcado para não ter impacto no banco (falta assumida/pagamento direto)
      if (registro.impactoBanco === false) {
        return 0;
      }
      // Se for TRE / Convocação Eleitoral (Ausência Justificada por lei eleitoral)
      if (
        registro.observacao &&
        (registro.observacao.toLowerCase().includes("tre") ||
          registro.observacao.toLowerCase().includes("eleitoral") ||
          registro.observacao.toLowerCase().includes("mesario") ||
          registro.observacao.toLowerCase().includes("mesário"))
      ) {
        return 0;
      }
      // falta não abonada (ou abonada === false / null) E com impacto no banco:
      // desconta minutos informados ou a jornada inteira
      if (minutos !== null && minutos > 0) {
        return -minutos;
      }
      return -jornada;

    case "negociacao_credito":
      return minutos && minutos > 0 ? minutos : 0;

    case "negociacao_debito":
      return -(minutos && minutos > 0 ? minutos : 0);

    case "ajuste":
      return minutos !== null && !isNaN(minutos) ? minutos : 0;

    default:
      return 0;
  }
}

/**
 * Calcula o saldo acumulado de um funcionário considerando todos os registros ativos.
 */
export function calcularSaldoFuncionario(
  funcionarioId: string,
  state: AppState
): number {
  const func = state.funcionarios.find((f) => f.id === funcionarioId);
  if (!func) return 0;

  const registrosAtivos = state.registros.filter(
    (r) => r.funcionarioId === funcionarioId && !r.excluidoEm
  );

  return registrosAtivos.reduce((total, reg) => {
    return total + calcularEfeitoRegistro(reg, func, state.meta.jornadaPadraoMin);
  }, 0);
}

/**
 * Calcula o saldo e métricas do funcionário no mês corrente especificado (padrão: mês atual).
 */
export function calcularMetricasMesFuncionario(
  funcionario: Funcionario,
  state: AppState,
  monthKey: string = getCurrentMonthKey()
): {
  saldoMes: number;
  atrasosMes: number;
  saidasMes: number;
  faltasNaoAbonadasMes: number;
  faltasAbonadasMes: number;
  negociacoesCreditoMes: number;
  negociacoesDebitoMes: number;
} {
  const registrosMes = state.registros.filter(
    (r) =>
      r.funcionarioId === funcionario.id &&
      !r.excluidoEm &&
      r.data.startsWith(monthKey)
  );

  let saldoMes = 0;
  let atrasosMes = 0;
  let saidasMes = 0;
  let faltasNaoAbonadasMes = 0;
  let faltasAbonadasMes = 0;
  let negociacoesCreditoMes = 0;
  let negociacoesDebitoMes = 0;

  for (const reg of registrosMes) {
    saldoMes += calcularEfeitoRegistro(reg, funcionario, state.meta.jornadaPadraoMin);

    if (reg.tipo === "atraso") {
      atrasosMes++;
    } else if (reg.tipo === "saida_antecipada") {
      saidasMes++;
    } else if (reg.tipo === "falta") {
      if (reg.abonada === true) {
        faltasAbonadasMes++;
      } else {
        faltasNaoAbonadasMes++;
      }
    } else if (reg.tipo === "negociacao_credito") {
      negociacoesCreditoMes++;
    } else if (reg.tipo === "negociacao_debito") {
      negociacoesDebitoMes++;
    }
  }

  return {
    saldoMes,
    atrasosMes,
    saidasMes,
    faltasNaoAbonadasMes,
    faltasAbonadasMes,
    negociacoesCreditoMes,
    negociacoesDebitoMes,
  };
}

export interface AusenciaMesServidor {
  monthKey: string;
  label: string;
  totalAusencias: number;
  totalAtestados: number;
  totalFaltas: number;
  totalFaltasAssumidas: number;
  totalAtrasos: number;
  saldoMes: number;
}

export interface ResumoAusenciasFuncionario {
  // Informações do período atualmente selecionado (seja um mês, um ano ou todo o histórico)
  periodoRotulo: string;
  periodoAusencias: number;
  periodoAtestados: number;
  periodoFaltas: number;
  periodoAtrasos: number;
  periodoSaidas: number;
  periodoCompensacoes: number;

  // Totais Históricos (todo o período registrado)
  totalAusencias: number; // soma de faltas abonadas (atestados) + faltas não abonadas
  totalAtestados: number; // faltas abonadas (atestado médico / licença legal / comprovada)
  totalFaltas: number; // faltas comuns não abonadas que geram débito no banco
  totalFaltasAssumidas: number; // faltas assumidas que NÃO geram débito
  totalAtrasos: number;
  totalSaidas: number;
  totalCompensacoes: number;

  // No Mês de Referência Corrente (ou mês passado como padrão)
  mesAusencias: number;
  mesAtestados: number;
  mesFaltas: number;
  mesAtrasos: number;
  mesSaidas: number;

  // Detalhamento mês a mês para histórico do servidor
  mesesDiscriminados: AusenciaMesServidor[];
}

/**
 * Calcula a quantidade de ausências, atestados médicos e faltas de uma pessoa específica,
 * com suporte a filtro flexível por mês específico, ano ou geral, e discriminação mês a mês.
 */
export function calcularAusenciasFuncionario(
  funcionarioId: string,
  state: AppState,
  filtro?: string | FiltroPeriodo
): ResumoAusenciasFuncionario {
  const func = state.funcionarios.find((f) => f.id === funcionarioId);
  const registrosAtivos = state.registros.filter(
    (r) => r.funcionarioId === funcionarioId && !r.excluidoEm
  );

  // Normaliza o filtro
  let filtroNormalizado: FiltroPeriodo;
  if (!filtro) {
    filtroNormalizado = { tipo: "todos", valor: "todos" };
  } else if (typeof filtro === "string") {
    if (filtro === "todos") {
      filtroNormalizado = { tipo: "todos", valor: "todos" };
    } else if (filtro.length === 4) {
      filtroNormalizado = { tipo: "ano", valor: filtro };
    } else {
      filtroNormalizado = { tipo: "mes", valor: filtro };
    }
  } else {
    filtroNormalizado = filtro;
  }

  const currentMonth = getCurrentMonthKey();

  let totalAtestados = 0;
  let totalFaltas = 0;
  let totalFaltasAssumidas = 0;
  let totalAtrasos = 0;
  let totalSaidas = 0;
  let totalCompensacoes = 0;

  let mesAtestados = 0;
  let mesFaltas = 0;
  let mesAtrasos = 0;
  let mesSaidas = 0;

  let periodoAtestados = 0;
  let periodoFaltas = 0;
  let periodoAtrasos = 0;
  let periodoSaidas = 0;
  let periodoCompensacoes = 0;

  // Agrupador mensal para detalhamento
  const mesesMap = new Map<string, AusenciaMesServidor>();

  for (const reg of registrosAtivos) {
    const regMonth = reg.data ? reg.data.slice(0, 7) : "";
    const regYear = reg.data ? reg.data.slice(0, 4) : "";
    const noMesCorrente = reg.data ? reg.data.startsWith(currentMonth) : false;

    // Verifica se pertence ao período filtrado
    let noPeriodo = false;
    if (filtroNormalizado.tipo === "todos") {
      noPeriodo = true;
    } else if (filtroNormalizado.tipo === "mes") {
      noPeriodo = regMonth === filtroNormalizado.valor;
    } else if (filtroNormalizado.tipo === "ano") {
      noPeriodo = regYear === filtroNormalizado.valor;
    }

    // Inicializa item do mês no agrupador
    if (regMonth && !mesesMap.has(regMonth)) {
      mesesMap.set(regMonth, {
        monthKey: regMonth,
        label: formatMonthYearFull(regMonth),
        totalAusencias: 0,
        totalAtestados: 0,
        totalFaltas: 0,
        totalFaltasAssumidas: 0,
        totalAtrasos: 0,
        saldoMes: 0,
      });
    }
    const mesObj = regMonth ? mesesMap.get(regMonth) : null;
    if (mesObj && func) {
      mesObj.saldoMes += calcularEfeitoRegistro(reg, func, state.meta.jornadaPadraoMin);
    }

    if (reg.tipo === "falta") {
      const isTre =
        reg.observacao &&
        (reg.observacao.toLowerCase().includes("tre") ||
          reg.observacao.toLowerCase().includes("eleitoral") ||
          reg.observacao.toLowerCase().includes("mesario") ||
          reg.observacao.toLowerCase().includes("mesário"));

      if (reg.abonada === true || isTre) {
        totalAtestados++;
        if (noMesCorrente) mesAtestados++;
        if (noPeriodo) periodoAtestados++;
        if (mesObj) {
          mesObj.totalAtestados++;
          mesObj.totalAusencias++;
        }
      } else if (reg.impactoBanco === false) {
        totalFaltasAssumidas++;
        // Para fins de contagem mensal no período e no mês corrente, vamos manter como "Falta" na soma geral de ausências
        // mas podemos separar se necessário. Por enquanto, conta no total de ausências.
        if (noMesCorrente) mesFaltas++; // mantendo no total de faltas do mês por enquanto
        if (noPeriodo) periodoFaltas++; 
        if (mesObj) {
          mesObj.totalFaltasAssumidas++;
          mesObj.totalAusencias++;
        }
      } else {
        totalFaltas++;
        if (noMesCorrente) mesFaltas++;
        if (noPeriodo) periodoFaltas++;
        if (mesObj) {
          mesObj.totalFaltas++;
          mesObj.totalAusencias++;
        }
      }
    } else if (reg.tipo === "atraso") {
      totalAtrasos++;
      if (noMesCorrente) mesAtrasos++;
      if (noPeriodo) periodoAtrasos++;
      if (mesObj) mesObj.totalAtrasos++;
    } else if (reg.tipo === "saida_antecipada") {
      totalSaidas++;
      if (noMesCorrente) mesSaidas++;
      if (noPeriodo) periodoSaidas++;
    } else if (reg.tipo === "negociacao_credito") {
      totalCompensacoes++;
      if (noPeriodo) periodoCompensacoes++;
    }
  }

  // Ordena os meses cronologicamente descrescente
  const mesesDiscriminados = Array.from(mesesMap.values()).sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey)
  );

  let periodoRotulo = "Todo o Período";
  if (filtroNormalizado.tipo === "mes") {
    periodoRotulo = formatMonthYearFull(filtroNormalizado.valor);
  } else if (filtroNormalizado.tipo === "ano") {
    periodoRotulo = `Ano ${filtroNormalizado.valor}`;
  }

  return {
    periodoRotulo,
    periodoAusencias: periodoAtestados + periodoFaltas,
    periodoAtestados,
    periodoFaltas,
    periodoAtrasos,
    periodoSaidas,
    periodoCompensacoes,
    totalAusencias: totalAtestados + totalFaltas + totalFaltasAssumidas,
    totalAtestados,
    totalFaltas,
    totalFaltasAssumidas,
    totalAtrasos,
    totalSaidas,
    totalCompensacoes,
    mesAusencias: mesAtestados + mesFaltas,
    mesAtestados,
    mesFaltas,
    mesAtrasos,
    mesSaidas,
    mesesDiscriminados,
  };
}

/**
 * Regra de Alertas:
 * Um funcionário entra em alerta se, no mês especificado (padrão: mês corrente), tiver:
 * (a) saldo devedor no mês ≥ 1 jornada de trabalho (saldoMes <= -jornada)
 * OU (b) 3 ou mais faltas não abonadas
 * OU (c) 3 ou mais atrasos
 * Motivos se acumulam (mostrar todos que se aplicarem).
 * Ordenados dos maiores devedores para os menores.
 */
export function calcularAlertas(
  state: AppState,
  monthKey: string = getCurrentMonthKey()
): AlertaFuncionario[] {
  const alertas: AlertaFuncionario[] = [];

  const funcionariosAtivos = state.funcionarios.filter((f) => f.ativo);

  for (const func of funcionariosAtivos) {
    const jornada = getJornadaEfetiva(func, state.meta.jornadaPadraoMin);
    const metricas = calcularMetricasMesFuncionario(func, state, monthKey);
    const saldoTotal = calcularSaldoFuncionario(func.id, state);

    const motivos: string[] = [];

    // (a) saldo devedor >= 1 jornada
    if (metricas.saldoMes <= -jornada) {
      motivos.push(`Saldo devedor no mês de ${Math.abs(metricas.saldoMes)} min (limite de 1 jornada: ${jornada} min)`);
    }

    // (b) 3 ou mais faltas não abonadas
    if (metricas.faltasNaoAbonadasMes >= 3) {
      motivos.push(`${metricas.faltasNaoAbonadasMes} faltas não abonadas no mês`);
    }

    // (c) 3 ou mais atrasos
    if (metricas.atrasosMes >= 3) {
      motivos.push(`${metricas.atrasosMes} atrasos registrados no mês`);
    }

    if (motivos.length > 0) {
      alertas.push({
        funcionario: func,
        saldoMinutosMes: metricas.saldoMes,
        saldoMinutosTotal: saldoTotal,
        atrasosMes: metricas.atrasosMes,
        faltasNaoAbonadasMes: metricas.faltasNaoAbonadasMes,
        motivos,
      });
    }
  }

  // Ordenar dos maiores devedores para os menores (saldo mais negativo primeiro)
  alertas.sort((a, b) => a.saldoMinutosTotal - b.saldoMinutosTotal);

  return alertas;
}

/**
 * Agrupa e calcula as estatísticas consolidadas por Mês e por Ano
 * para toda a escola EMDRA.
 */
export function calcularConsolidadoPorMesEAno(state: AppState): {
  consolidadoMeses: ConsolidadoMesAno[];
  consolidadoAnos: ConsolidadoAno[];
  mesesDisponiveis: string[];
  anosDisponiveis: number[];
} {
  const funcMap = new Map(state.funcionarios.map((f) => [f.id, f]));
  const mapaMeses = new Map<string, {
    monthKey: string;
    totalAusencias: number;
    totalAtestados: number;
    totalFaltas: number;
    totalFaltasAssumidas: number;
    totalAtrasos: number;
    totalSaidas: number;
    totalCompensacoes: number;
    debitoMin: number;
    creditoMin: number;
    saldoMin: number;
    servidoresAusenciaSet: Set<string>;
    servidoresAtestadoSet: Set<string>;
    servidoresFaltaSet: Set<string>;
  }>();

  // Garante que o mês atual esteja na lista mesmo sem registros
  const mesAtual = getCurrentMonthKey();
  if (!mapaMeses.has(mesAtual)) {
    mapaMeses.set(mesAtual, {
      monthKey: mesAtual,
      totalAusencias: 0,
      totalAtestados: 0,
      totalFaltas: 0,
      totalFaltasAssumidas: 0,
      totalAtrasos: 0,
      totalSaidas: 0,
      totalCompensacoes: 0,
      debitoMin: 0,
      creditoMin: 0,
      saldoMin: 0,
      servidoresAusenciaSet: new Set(),
      servidoresAtestadoSet: new Set(),
      servidoresFaltaSet: new Set(),
    });
  }

  // Itera sobre todos os registros ativos
  for (const reg of state.registros) {
    if (reg.excluidoEm || !reg.data) continue;
    const mKey = reg.data.slice(0, 7);
    if (!mKey || !mKey.includes("-")) continue;

    if (!mapaMeses.has(mKey)) {
      mapaMeses.set(mKey, {
        monthKey: mKey,
        totalAusencias: 0,
        totalAtestados: 0,
        totalFaltas: 0,
        totalFaltasAssumidas: 0,
        totalAtrasos: 0,
        totalSaidas: 0,
        totalCompensacoes: 0,
        debitoMin: 0,
        creditoMin: 0,
        saldoMin: 0,
        servidoresAusenciaSet: new Set(),
        servidoresAtestadoSet: new Set(),
        servidoresFaltaSet: new Set(),
      });
    }

    const item = mapaMeses.get(mKey)!;
    const func = funcMap.get(reg.funcionarioId);
    if (func) {
      const efeito = calcularEfeitoRegistro(reg, func, state.meta.jornadaPadraoMin);
      item.saldoMin += efeito;
      if (efeito < 0) {
        item.debitoMin += Math.abs(efeito);
      } else if (efeito > 0) {
        item.creditoMin += efeito;
      }
    }

    if (reg.tipo === "falta") {
      item.servidoresAusenciaSet.add(reg.funcionarioId);
      if (reg.abonada === true) {
        item.totalAtestados++;
        item.totalAusencias++;
        item.servidoresAtestadoSet.add(reg.funcionarioId);
      } else if (reg.impactoBanco === false) {
        item.totalFaltasAssumidas++;
        item.totalAusencias++;
        // Não adicionamos ao servidoresFaltaSet se for assumida? Geralmente esse set é para alertas.
        // Vamos manter fora do set de devedores se for assumida.
      } else {
        item.totalFaltas++;
        item.totalAusencias++;
        item.servidoresFaltaSet.add(reg.funcionarioId);
      }
    } else if (reg.tipo === "atraso") {
      item.totalAtrasos++;
    } else if (reg.tipo === "saida_antecipada") {
      item.totalSaidas++;
    } else if (reg.tipo === "negociacao_credito") {
      item.totalCompensacoes++;
    }
  }

  // Converte para ConsolidadoMesAno e ordena descrescente
  const consolidadoMeses: ConsolidadoMesAno[] = Array.from(mapaMeses.values())
    .map((item) => {
      const [yStr, mStr] = item.monthKey.split("-");
      const year = Number(yStr) || 2026;
      const month = Number(mStr) || 1;
      return {
        monthKey: item.monthKey,
        year,
        month,
        label: formatMonthYearFull(item.monthKey),
        labelCurto: formatMonthName(item.monthKey),
        totalAusencias: item.totalAusencias,
        totalAtestados: item.totalAtestados,
        totalFaltas: item.totalFaltas,
        totalFaltasAssumidas: item.totalFaltasAssumidas,
        totalAtrasos: item.totalAtrasos,
        totalSaidas: item.totalSaidas,
        totalCompensacoes: item.totalCompensacoes,
        debitoMin: item.debitoMin,
        creditoMin: item.creditoMin,
        saldoMin: item.saldoMin,
        servidoresComAusencia: item.servidoresAusenciaSet.size,
        servidoresComAtestado: item.servidoresAtestadoSet.size,
        servidoresComFalta: item.servidoresFaltaSet.size,
      };
    })
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  // Agrupa por Ano
  const mapaAnos = new Map<number, ConsolidadoAno>();
  for (const cm of consolidadoMeses) {
    if (!mapaAnos.has(cm.year)) {
      mapaAnos.set(cm.year, {
        year: cm.year,
        label: `Ano ${cm.year}`,
        totalAusencias: 0,
        totalAtestados: 0,
        totalFaltas: 0,
        totalAtrasos: 0,
        totalSaidas: 0,
        debitoMin: 0,
        creditoMin: 0,
        saldoMin: 0,
        meses: [],
      });
    }
    const ca = mapaAnos.get(cm.year)!;
    ca.totalAusencias += cm.totalAusencias;
    ca.totalAtestados += cm.totalAtestados;
    ca.totalFaltas += cm.totalFaltas;
    ca.totalAtrasos += cm.totalAtrasos;
    ca.totalSaidas += cm.totalSaidas;
    ca.debitoMin += cm.debitoMin;
    ca.creditoMin += cm.creditoMin;
    ca.saldoMin += cm.saldoMin;
    ca.meses.push(cm);
  }

  const consolidadoAnos = Array.from(mapaAnos.values()).sort((a, b) => b.year - a.year);
  const anosDisponiveis = consolidadoAnos.map((a) => a.year);
  const mesesDisponiveis = consolidadoMeses.map((m) => m.monthKey);

  return {
    consolidadoMeses,
    consolidadoAnos,
    mesesDisponiveis,
    anosDisponiveis,
  };
}

/**
 * Estatísticas gerais para o Painel com suporte a filtro por período (mês ou ano).
 */
export function calcularEstatisticasGerais(
  state: AppState,
  filtro?: FiltroPeriodo | string
) {
  const funcionariosAtivos = state.funcionarios.filter((f) => f.ativo);
  const totalFuncionariosAtivos = funcionariosAtivos.length;

  let filtroNormalizado: FiltroPeriodo;
  if (!filtro) {
    filtroNormalizado = { tipo: "todos", valor: "todos" };
  } else if (typeof filtro === "string") {
    if (filtro === "todos") {
      filtroNormalizado = { tipo: "todos", valor: "todos" };
    } else if (filtro.length === 4) {
      filtroNormalizado = { tipo: "ano", valor: filtro };
    } else {
      filtroNormalizado = { tipo: "mes", valor: filtro };
    }
  } else {
    filtroNormalizado = filtro;
  }

  let totalEmDebito = 0; // soma dos saldos negativos (valor absoluto)
  let totalEmCredito = 0; // soma dos saldos positivos
  let contagemDevedores = 0;
  let contagemCredito = 0;
  let contagemEmDia = 0;

  const saldos = funcionariosAtivos.map((f) => {
    const saldo = calcularSaldoFuncionario(f.id, state);
    if (saldo < 0) {
      totalEmDebito += Math.abs(saldo);
      contagemDevedores++;
    } else if (saldo > 0) {
      totalEmCredito += saldo;
      contagemCredito++;
    } else {
      contagemEmDia++;
    }
    return { funcionario: f, saldo };
  });

  const saldoLiquidoEscola = totalEmCredito - totalEmDebito;

  // Alertas do mês selecionado (se filtro for mês) ou mês corrente
  const mesAlerta = filtroNormalizado.tipo === "mes" ? filtroNormalizado.valor : getCurrentMonthKey();
  const alertas = calcularAlertas(state, mesAlerta);

  // Rankings top 5
  const maioresDevedores = [...saldos]
    .filter((s) => s.saldo < 0)
    .sort((a, b) => a.saldo - b.saldo)
    .slice(0, 5);

  const maioresCreditos = [...saldos]
    .filter((s) => s.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo)
    .slice(0, 5);

  // Ausências e atestados consolidados de toda a equipe para o período filtrado
  let totalGeralAusencias = 0;
  let totalGeralAtestados = 0;
  let totalGeralFaltas = 0;
  let totalGeralAtrasos = 0;

  const ausenciasPorFuncionario = funcionariosAtivos.map((f) => {
    const res = calcularAusenciasFuncionario(f.id, state, filtroNormalizado);

    totalGeralAusencias += res.periodoAusencias;
    totalGeralAtestados += res.periodoAtestados;
    totalGeralFaltas += res.periodoFaltas;
    totalGeralAtrasos += res.periodoAtrasos;

    return {
      funcionario: f,
      totalAusencias: res.periodoAusencias,
      totalAtestados: res.periodoAtestados,
      totalFaltas: res.periodoFaltas,
      totalAtrasos: res.periodoAtrasos,
      totalHistoricoAusencias: res.totalAusencias,
      totalHistoricoAtestados: res.totalAtestados,
      totalHistoricoFaltas: res.totalFaltas,
      mesAusencias: res.mesAusencias,
      mesAtestados: res.mesAtestados,
      mesFaltas: res.mesFaltas,
      saldo: calcularSaldoFuncionario(f.id, state),
      mesesDiscriminados: res.mesesDiscriminados,
    };
  });

  const servidoresComAusencias = ausenciasPorFuncionario
    .filter((a) => a.totalAusencias > 0)
    .sort((a, b) => b.totalAusencias - a.totalAusencias || b.totalFaltas - a.totalFaltas);

  let rotuloPeriodo = "Todo o Período";
  if (filtroNormalizado.tipo === "mes") {
    rotuloPeriodo = formatMonthYearFull(filtroNormalizado.valor);
  } else if (filtroNormalizado.tipo === "ano") {
    rotuloPeriodo = `Ano ${filtroNormalizado.valor}`;
  }

  return {
    filtroPeriodo: filtroNormalizado,
    rotuloPeriodo,
    totalFuncionariosAtivos,
    quantosEmAlerta: alertas.length,
    saldoLiquidoEscola,
    totalEmDebito,
    totalEmCredito,
    contagemDevedores,
    contagemCredito,
    contagemEmDia,
    alertas,
    maioresDevedores,
    maioresCreditos,
    totalGeralAusencias,
    totalGeralAtestados,
    totalGeralFaltas,
    totalGeralAtrasos,
    servidoresComAusencias,
  };
}

/**
 * Gera estatísticas dos últimos 6 meses (débito x crédito) para o gráfico SVG manual
 */
export function calcularHistorico6Meses(state: AppState) {
  const meses: { monthKey: string; debitoMin: number; creditoMin: number }[] = [];
  const now = new Date();

  // Gera as 6 chaves de meses anteriores em ordem cronológica
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    meses.push({
      monthKey: `${y}-${m}`,
      debitoMin: 0,
      creditoMin: 0,
    });
  }

  // Preenche valores com base nos registros ativos
  const funcMap = new Map(state.funcionarios.map((f) => [f.id, f]));

  for (const reg of state.registros) {
    if (reg.excluidoEm) continue;
    const func = funcMap.get(reg.funcionarioId);
    if (!func) continue;

    const regMonth = reg.data.slice(0, 7);
    const item = meses.find((m) => m.monthKey === regMonth);
    if (!item) continue;

    const efeito = calcularEfeitoRegistro(reg, func, state.meta.jornadaPadraoMin);
    if (efeito > 0) {
      item.creditoMin += efeito;
    } else if (efeito < 0) {
      item.debitoMin += Math.abs(efeito);
    }
  }

  return meses;
}

/**
 * Distribuição de registros por tipo (todo o histórico)
 */
export function calcularDistribuicaoPorTipo(state: AppState) {
  const contagem: Record<TipoRegistro, number> = {
    atraso: 0,
    saida_antecipada: 0,
    falta: 0,
    negociacao_credito: 0,
    negociacao_debito: 0,
    ajuste: 0,
  };

  for (const reg of state.registros) {
    if (!reg.excluidoEm) {
      contagem[reg.tipo] = (contagem[reg.tipo] || 0) + 1;
    }
  }

  return [
    { tipo: "atraso" as TipoRegistro, label: "Atrasos", count: contagem.atraso, color: "#b84a28" },
    { tipo: "saida_antecipada" as TipoRegistro, label: "Saídas Antecipadas", count: contagem.saida_antecipada, color: "#d97736" },
    { tipo: "falta" as TipoRegistro, label: "Faltas", count: contagem.falta, color: "#9c3c1e" },
    { tipo: "negociacao_credito" as TipoRegistro, label: "Compensações (+)", count: contagem.negociacao_credito, color: "#2e7d32" },
    { tipo: "negociacao_debito" as TipoRegistro, label: "Compensações (-)", count: contagem.negociacao_debito, color: "#e65100" },
    { tipo: "ajuste" as TipoRegistro, label: "Ajustes Manuais", count: contagem.ajuste, color: "#546e7a" },
  ];
}

/**
 * Encontra todos os registros relacionados a um atestado ou período de múltiplos dias
 * de um mesmo funcionário para permitir exclusão em lote ou unitária.
 */
export function encontrarRegistrosRelacionadosAtestado(
  registroAlvo: Registro,
  todosRegistros: Registro[]
): Registro[] {
  if (!registroAlvo) return [];
  const relacionados: Registro[] = [registroAlvo];

  const outros = todosRegistros.filter((r) => {
    if (r.id === registroAlvo.id || r.excluidoEm) return false;
    if (r.funcionarioId !== registroAlvo.funcionarioId) return false;

    // Critério 1: Criados praticamente no mesmo momento (expansão em loop de dias)
    if (
      registroAlvo.criadoEm &&
      r.criadoEm &&
      Math.abs(new Date(r.criadoEm).getTime() - new Date(registroAlvo.criadoEm).getTime()) < 60000
    ) {
      return true;
    }

    // Critério 2: Observação idêntica de atestado ou padrão "(dia X de Y)"
    if (
      registroAlvo.observacao &&
      r.observacao &&
      registroAlvo.tipo === r.tipo &&
      registroAlvo.abonada === r.abonada
    ) {
      const obsAlvoClean = registroAlvo.observacao.replace(/\(dia \d+ de \d+\)/, "").trim();
      const rObsClean = r.observacao.replace(/\(dia \d+ de \d+\)/, "").trim();
      if (obsAlvoClean && obsAlvoClean === rObsClean) {
        const diffDias = Math.abs(
          (new Date(r.data).getTime() - new Date(registroAlvo.data).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDias <= 35) {
          return true;
        }
      }
    }

    return false;
  });

  return [...relacionados, ...outros].sort((a, b) => a.data.localeCompare(b.data));
}

