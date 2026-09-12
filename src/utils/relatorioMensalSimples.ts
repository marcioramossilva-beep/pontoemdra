import { AppState, Funcionario, Registro } from "../types";
import { formatMinutes, formatMonthYearFull, getCurrentMonthKey } from "./dateUtils";
import { calcularEfeitoRegistro, calcularSaldoFuncionario } from "./calculations";

export interface ItemRelatorioMensalFuncionario {
  funcionarioId: string;
  nome: string;
  bm: string;
  cargo: string;
  ativo: boolean;

  // Faltas no mês selecionado
  totalFaltas: number; // todas as faltas (débito + atestados + assumidas)
  faltasDebito: number; // faltas com débito no banco de horas
  faltasAtestado: number; // faltas abonadas (atestado médico / licença)
  faltasAssumidas: number; // faltas assumidas (desconto em folha)
  detalhesFaltas: string[];

  // Atrasos no mês selecionado
  totalAtrasos: number; // ocorrências de atraso
  minutosAtraso: number; // soma em minutos de atrasos
  totalSaidas: number; // saídas antecipadas
  minutosSaidas: number;
  detalhesAtrasos: string[];

  // Banco de Horas
  saldoMesMinutos: number; // créditos do mês menos débitos do mês
  saldoMesFormatado: string;
  saldoAcumuladoMinutos: number; // saldo geral de todo o banco de horas
  saldoAcumuladoFormatado: string;
  creditosMesMinutos: number;
  debitosMesMinutos: number;

  // Sinalizador se teve apontamentos no mês
  temOcorrenciasNoMes: boolean;
}

export interface TotaisEscolaMes {
  monthKey: string;
  rotuloMes: string;
  totalServidores: number;
  servidoresComFaltas: number;
  servidoresComAtrasos: number;
  totalFaltasEscola: number;
  totalFaltasDebitoEscola: number;
  totalFaltasAtestadoEscola: number;
  totalFaltasAssumidasEscola: number;
  totalAtrasosEscola: number;
  totalMinutosAtrasosEscola: number;
  saldoLiquidoEscolaMes: number;
  saldoLiquidoEscolaAcumulado: number;
}

export interface ResultadoRelatorioMensal {
  monthKey: string;
  rotuloMes: string;
  itens: ItemRelatorioMensalFuncionario[];
  totais: TotaisEscolaMes;
}

/**
 * Formata minutos em padrão descritivo amigável sem sinal (ex: "30 min", "1h 30m").
 */
export function formatarMinutosSimples(minutos: number): string {
  if (!minutos || minutos === 0) return "0 min";
  const abs = Math.abs(minutos);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/**
 * Extrai todos os meses disponíveis no estado (a partir dos registros ou lista padrão de 2026).
 */
export function obterMesesDisponiveis(state: AppState): { key: string; label: string }[] {
  const mesesSet = new Set<string>();

  // Adiciona meses padrão do ano letivo de 2026 a partir de Setembro (dados anteriores apagados)
  const mesesLetivos2026 = [
    "2026-12",
    "2026-11",
    "2026-10",
    "2026-09",
  ];
  mesesLetivos2026.forEach((m) => mesesSet.add(m));

  // Adiciona qualquer outro mês que possua registros no estado
  state.registros.forEach((r) => {
    if (r.data && r.data.length >= 7) {
      mesesSet.add(r.data.slice(0, 7));
    }
  });

  const arrayMeses = Array.from(mesesSet).sort((a, b) => b.localeCompare(a));
  return arrayMeses.map((key) => ({
    key,
    label: formatMonthYearFull(key),
  }));
}

/**
 * Calcula os totais de faltas, atrasos e banco de horas de todos os funcionários em um mês específico.
 */
export function calcularRelatorioMensalFuncionarios(
  state: AppState,
  monthKey: string,
  apenasAtivos: boolean = true
): ResultadoRelatorioMensal {
  const rotuloMes = formatMonthYearFull(monthKey);
  const jornadaPadrao = state.meta.jornadaPadraoMin || 240;

  // Filtra funcionários
  const funcionarios = apenasAtivos
    ? state.funcionarios.filter((f) => f.ativo)
    : [...state.funcionarios];

  // Registros ativos do mês específico
  const registrosMes = state.registros.filter(
    (r) => !r.excluidoEm && r.data && r.data.startsWith(monthKey)
  );

  // Mapeia registros por funcionário para velocidade
  const registrosPorFuncionario = new Map<string, Registro[]>();
  registrosMes.forEach((r) => {
    const list = registrosPorFuncionario.get(r.funcionarioId) || [];
    list.push(r);
    registrosPorFuncionario.set(r.funcionarioId, list);
  });

  let servidoresComFaltas = 0;
  let servidoresComAtrasos = 0;
  let totalFaltasEscola = 0;
  let totalFaltasDebitoEscola = 0;
  let totalFaltasAtestadoEscola = 0;
  let totalFaltasAssumidasEscola = 0;
  let totalAtrasosEscola = 0;
  let totalMinutosAtrasosEscola = 0;
  let saldoLiquidoEscolaMes = 0;
  let saldoLiquidoEscolaAcumulado = 0;

  const itens: ItemRelatorioMensalFuncionario[] = funcionarios.map((func) => {
    const regs = registrosPorFuncionario.get(func.id) || [];

    let totalFaltas = 0;
    let faltasDebito = 0;
    let faltasAtestado = 0;
    let faltasAssumidas = 0;
    const detalhesFaltas: string[] = [];

    let totalAtrasos = 0;
    let minutosAtraso = 0;
    let totalSaidas = 0;
    let minutosSaidas = 0;
    const detalhesAtrasos: string[] = [];

    let saldoMesMinutos = 0;
    let creditosMesMinutos = 0;
    let debitosMesMinutos = 0;

    regs.forEach((reg) => {
      const efeito = calcularEfeitoRegistro(reg, func, jornadaPadrao);
      saldoMesMinutos += efeito;
      if (efeito > 0) creditosMesMinutos += efeito;
      else if (efeito < 0) debitosMesMinutos += Math.abs(efeito);

      const dataDia = reg.data.slice(8, 10);
      const dataFormatada = `${dataDia}/${reg.data.slice(5, 7)}`;

      if (reg.tipo === "falta") {
        totalFaltas++;
        if (reg.abonada === true) {
          faltasAtestado++;
          detalhesFaltas.push(`${dataFormatada} (Atestado)`);
        } else if (reg.impactoBanco === false) {
          faltasAssumidas++;
          detalhesFaltas.push(`${dataFormatada} (Assumida/Folha)`);
        } else {
          faltasDebito++;
          detalhesFaltas.push(`${dataFormatada} (Débito)`);
        }
      } else if (reg.tipo === "atraso") {
        totalAtrasos++;
        const min = reg.minutos && reg.minutos > 0 ? Number(reg.minutos) : 0;
        minutosAtraso += min;
        detalhesAtrasos.push(`${dataFormatada} (${formatarMinutosSimples(min)})`);
      } else if (reg.tipo === "saida_antecipada") {
        totalSaidas++;
        const min = reg.minutos && reg.minutos > 0 ? Number(reg.minutos) : 0;
        minutosSaidas += min;
        detalhesAtrasos.push(`${dataFormatada} (Saída ${formatarMinutosSimples(min)})`);
      }
    });

    const saldoAcumuladoMinutos = calcularSaldoFuncionario(func.id, state);

    if (totalFaltas > 0) servidoresComFaltas++;
    if (totalAtrasos > 0) servidoresComAtrasos++;

    totalFaltasEscola += totalFaltas;
    totalFaltasDebitoEscola += faltasDebito;
    totalFaltasAtestadoEscola += faltasAtestado;
    totalFaltasAssumidasEscola += faltasAssumidas;
    totalAtrasosEscola += totalAtrasos;
    totalMinutosAtrasosEscola += minutosAtraso;
    saldoLiquidoEscolaMes += saldoMesMinutos;
    saldoLiquidoEscolaAcumulado += saldoAcumuladoMinutos;

    const temOcorrenciasNoMes =
      regs.length > 0 || totalFaltas > 0 || totalAtrasos > 0 || saldoMesMinutos !== 0;

    return {
      funcionarioId: func.id,
      nome: func.nome,
      bm: func.bm || "",
      cargo: func.cargo || "Servidor",
      ativo: func.ativo,
      totalFaltas,
      faltasDebito,
      faltasAtestado,
      faltasAssumidas,
      detalhesFaltas,
      totalAtrasos,
      minutosAtraso,
      totalSaidas,
      minutosSaidas,
      detalhesAtrasos,
      saldoMesMinutos,
      saldoMesFormatado: formatMinutes(saldoMesMinutos),
      saldoAcumuladoMinutos,
      saldoAcumuladoFormatado: formatMinutes(saldoAcumuladoMinutos),
      creditosMesMinutos,
      debitosMesMinutos,
      temOcorrenciasNoMes,
    };
  });

  // Ordena por nome alfabético por padrão
  itens.sort((a, b) => a.nome.localeCompare(b.nome));

  const totais: TotaisEscolaMes = {
    monthKey,
    rotuloMes,
    totalServidores: funcionarios.length,
    servidoresComFaltas,
    servidoresComAtrasos,
    totalFaltasEscola,
    totalFaltasDebitoEscola,
    totalFaltasAtestadoEscola,
    totalFaltasAssumidasEscola,
    totalAtrasosEscola,
    totalMinutosAtrasosEscola,
    saldoLiquidoEscolaMes,
    saldoLiquidoEscolaAcumulado,
  };

  return {
    monthKey,
    rotuloMes,
    itens,
    totais,
  };
}

export type FormatoListaSimples = "detalhado" | "compacto" | "ocorrencias_apenas";

/**
 * Gera o texto do relatório em formato de lista simples conforme solicitado.
 */
export function gerarTextoRelatorioListaSimples(
  resultado: ResultadoRelatorioMensal,
  formato: FormatoListaSimples = "detalhado"
): string {
  const { rotuloMes, itens, totais } = resultado;
  const dataHoje = new Date().toLocaleDateString("pt-BR");
  const horaHoje = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  const itensFiltrados =
    formato === "ocorrencias_apenas"
      ? itens.filter((it) => it.temOcorrenciasNoMes)
      : itens;

  // 1. Cabeçalho Geral
  const cabecalho = [
    "================================================================================",
    "ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA",
    "SISTEMA INTEGRADO DE GESTÃO DE PONTO & BANCO DE HORAS",
    `RELATÓRIO MENSAL DE FREQUÊNCIA: FALTAS, ATRASOS E BANCO DE HORAS`,
    `MÊS DE REFERÊNCIA: ${rotuloMes.toUpperCase()}`,
    `Data de Emissão: ${dataHoje} às ${horaHoje} | Total de Servidores Listados: ${itensFiltrados.length}`,
    "================================================================================",
    "",
  ];

  if (itensFiltrados.length === 0) {
    return [
      ...cabecalho,
      "Nenhum registro encontrado para os critérios selecionados neste mês.",
      "",
    ].join("\n");
  }

  // 2. Modelo Detalhado Numerado (Padrão para relatórios formais)
  if (formato === "detalhado") {
    const linhas: string[] = [];

    itensFiltrados.forEach((it, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const bm = it.bm ? ` | BM: ${it.bm}` : "";
      const cargo = it.cargo ? ` | ${it.cargo}` : "";

      // Descrição de faltas
      let descFaltas = `${it.totalFaltas}`;
      if (it.totalFaltas > 0) {
        const partesFalta: string[] = [];
        if (it.faltasDebito > 0) partesFalta.push(`${it.faltasDebito} com débito`);
        if (it.faltasAtestado > 0) partesFalta.push(`${it.faltasAtestado} atestado(s)`);
        if (it.faltasAssumidas > 0) partesFalta.push(`${it.faltasAssumidas} assumida(s)`);
        if (partesFalta.length > 0) descFaltas += ` (${partesFalta.join(", ")})`;
      }

      // Descrição de atrasos
      let descAtrasos = `${it.totalAtrasos}`;
      if (it.totalAtrasos > 0) {
        descAtrasos += ` (${formatarMinutosSimples(it.minutosAtraso)})`;
      } else {
        descAtrasos += " (0 min)";
      }

      linhas.push(
        `${num}. ${it.nome.toUpperCase()}${bm}${cargo}`,
        `    • Total de Faltas no Mês: ${descFaltas}`,
        `    • Total de Atrasos no Mês: ${descAtrasos}`,
        `    • Banco de Horas no Mês: ${it.saldoMesFormatado}`,
        `    • Saldo Geral Acumulado: ${it.saldoAcumuladoFormatado}`,
        ""
      );
    });

    const rodape = [
      "--------------------------------------------------------------------------------",
      `RESUMO CONSOLIDADO DA ESCOLA EM ${rotuloMes.toUpperCase()}:`,
      `• Total de Servidores Avaliados: ${totais.totalServidores}`,
      `• Servidores com Faltas: ${totais.servidoresComFaltas} (${totais.totalFaltasEscola} falta(s) no total: ${totais.totalFaltasDebitoEscola} débito, ${totais.totalFaltasAtestadoEscola} atestado, ${totais.totalFaltasAssumidasEscola} folha)`,
      `• Servidores com Atrasos: ${totais.servidoresComAtrasos} (${totais.totalAtrasosEscola} atraso(s), somando ${formatarMinutosSimples(totais.totalMinutosAtrasosEscola)})`,
      `• Saldo Líquido da Escola no Mês: ${formatMinutes(totais.saldoLiquidoEscolaMes)}`,
      `• Saldo Líquido Geral Acumulado: ${formatMinutes(totais.saldoLiquidoEscolaAcumulado)}`,
      "================================================================================",
      "Relatório oficial gerado pela secretaria escolar para controle e conferência.",
    ];

    return [...cabecalho, ...linhas, ...rodape].join("\n");
  }

  // 3. Modelo Compacto (Linha única por servidor - ideal para mensagens e leitura rápida)
  if (formato === "compacto" || formato === "ocorrencias_apenas") {
    const linhas: string[] = [];

    itensFiltrados.forEach((it, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const bm = it.bm ? ` (${it.bm})` : "";
      const atrasoStr =
        it.totalAtrasos > 0
          ? `${it.totalAtrasos} (${formatarMinutosSimples(it.minutosAtraso)})`
          : "0";

      linhas.push(
        `${num}. ${it.nome}${bm} | Faltas: ${it.totalFaltas} | Atrasos: ${atrasoStr} | Banco Mês: ${it.saldoMesFormatado} | Acumulado: ${it.saldoAcumuladoFormatado}`
      );
    });

    const rodape = [
      "",
      "--------------------------------------------------------------------------------",
      `TOTAIS DO MÊS: ${totais.totalFaltasEscola} faltas | ${totais.totalAtrasosEscola} atrasos (${formatarMinutosSimples(totais.totalMinutosAtrasosEscola)}) | Saldo Mês Escola: ${formatMinutes(totais.saldoLiquidoEscolaMes)}`,
      "================================================================================",
    ];

    return [...cabecalho, ...linhas, ...rodape].join("\n");
  }

  return "";
}

/**
 * Gera arquivo CSV para download em planilha Excel com ponto e vírgula.
 */
export function gerarCsvRelatorioMensal(resultado: ResultadoRelatorioMensal): string {
  const cabecalho = [
    "Ordem;Nome do Funcionário;BM;Cargo;Mês;Faltas Totais;Faltas com Débito;Atestados Médicos;Faltas Assumidas;Atrasos Ocorrências;Atrasos Minutos;Atrasos Formatado;Banco de Horas no Mês (min);Banco de Horas no Mês (formatado);Saldo Acumulado (min);Saldo Acumulado (formatado)",
  ];

  const linhas = resultado.itens.map((it, idx) => {
    return [
      idx + 1,
      `"${it.nome}"`,
      `"${it.bm}"`,
      `"${it.cargo}"`,
      `"${resultado.rotuloMes}"`,
      it.totalFaltas,
      it.faltasDebito,
      it.faltasAtestado,
      it.faltasAssumidas,
      it.totalAtrasos,
      it.minutosAtraso,
      `"${formatarMinutosSimples(it.minutosAtraso)}"`,
      it.saldoMesMinutos,
      `"${it.saldoMesFormatado}"`,
      it.saldoAcumuladoMinutos,
      `"${it.saldoAcumuladoFormatado}"`,
    ].join(";");
  });

  return [...cabecalho, ...linhas].join("\n");
}
