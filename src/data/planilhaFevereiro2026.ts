import { Registro } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE FEVEREIRO DE 2026
 */

function gerarRegistrosPeriodo(
  funcId: string,
  dataInicio: string, // AAAA-MM-DD
  dataFim: string, // AAAA-MM-DD
  observacaoBase: string,
  tipo: Registro["tipo"] = "falta",
  abonada: boolean = true,
  minutos: number | null = null
): Registro[] {
  const regs: Registro[] = [];
  const start = new Date(`${dataInicio}T12:00:00Z`);
  const end = new Date(`${dataFim}T12:00:00Z`);

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  for (let i = 0; i < diffDays; i++) {
    const cur = new Date(start);
    cur.setUTCDate(cur.getUTCDate() + i);
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cur.getUTCDate()).padStart(2, "0");
    const dataStr = `${y}-${m}-${d}`;

    const obs = diffDays > 1 ? `${observacaoBase} (dia ${i + 1} de ${diffDays})` : observacaoBase;

    regs.push({
      id: `reg-feb26-${funcId}-${dataStr}-${i}`,
      funcionarioId: funcId,
      tipo,
      data: dataStr,
      minutos,
      abonada,
      observacao: obs,
      origem: "planilha",
      criadoEm: "2026-09-09T16:58:00.000Z",
      excluidoEm: null,
    });
  }

  return regs;
}

export function getRegistrosFevereiro2026(): Registro[] {
  return [
    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-02-11", "2026-02-11", "0538 - Licença Méd. Dispensada da Perícia"),
    
    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-02-23", "2026-02-23", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-02-23", "2026-02-23", "0538 - Licença Méd. Dispensada da Perícia"),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-02-12", "2026-02-12", "0538 - Licença Méd. Dispensada da Perícia"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-02-20", "2026-02-20", "0538 - Licença Méd. Dispensada da Perícia"),

    // EDNEIA ANGELICA GOMES (0967258)
    ...gerarRegistrosPeriodo("func-0967258", "2026-02-24", "2026-02-28", "0516 - Licença Médica GESER"),

    // SIMONE CRISTINA DA COSTA VALLORY (1028748)
    ...gerarRegistrosPeriodo("func-1028748", "2026-02-02", "2026-02-28", "0029 - FÉRIAS REGULAMENTARES"),

    // SUZETE DUTRA DE SOUZA (1034594)
    ...gerarRegistrosPeriodo("func-1034594", "2026-02-03", "2026-02-03", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1034594", "2026-02-04", "2026-02-07", "0516 - Licença Médica GESER"),

    // SONIA PATRICIA TEIXEIRA DOS SANTOS MOREIRA (1060153)
    ...gerarRegistrosPeriodo("func-1060153", "2026-02-20", "2026-02-20", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1060153", "2026-02-23", "2026-02-26", "0516 - Licença Médica GESER"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-02-05", "2026-02-05", "0020 - FALTA", "falta", false),

    // WANDERSON DOUGLAS DE ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-02-06", "2026-02-06", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-02-10", "2026-02-28", "0516 - Licença Médica GESER"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-02-12", "2026-02-12", "0538 - Licença Méd. Dispensada da Perícia"),

    // DARC APARECIDA de OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-02-11", "2026-02-11", "0538 - Licença Méd. Dispensada da Perícia"),

    // GUILHERME EMANUEL SILVA E COTA (1186238)
    ...gerarRegistrosPeriodo("func-1186238", "2026-02-12", "2026-02-12", "0538 - Licença Méd. Dispensada da Perícia"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-02-19", "2026-02-19", "0538 - Licença Méd. Dispensada da Perícia"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-02-23", "2026-02-25", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-02-08", "2026-02-11", "0516 - Licença Médica GESER"),

    // MARGARETH MARTINS DE SOUZA SILVA (3215839)
    ...gerarRegistrosPeriodo("func-3215839", "2026-02-23", "2026-02-25", "0538 - Licença Méd. Dispensada da Perícia"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-02-09", "2026-02-13", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3255563", "2026-02-13", "2026-02-28", "0034 - Licença Maternidade"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-02-25", "2026-02-25", "0538 - Licença Méd. Dispensada da Perícia"),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-02-24", "2026-02-25", "0538 - Licença Méd. Dispensada da Perícia"),
  ];
}
