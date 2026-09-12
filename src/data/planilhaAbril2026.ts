import { Registro } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE ABRIL DE 2026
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
      id: `reg-apr26-${funcId}-${dataStr}-${i}`,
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

export function getRegistrosAbril2026(): Registro[] {
  return [
    // AGDA ELISA NUNES COSTA (0459074)
    ...gerarRegistrosPeriodo("func-0459074", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // LILIANE ARAUJO NICOLAU REIS (0782673)
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-08", "2026-04-10", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-28", "2026-04-30", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-06", "2026-04-06", "1001 - Atrasos", "atraso", false, 30),
    ...gerarRegistrosPeriodo("func-0782673", "2026-04-23", "2026-04-23", "0020 - FALTA", "falta", false),

    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-04-08", "2026-04-08", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-04-28", "2026-04-30", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-04-13", "2026-04-13", "0020 - FALTA", "falta", false),
    ...gerarRegistrosPeriodo("func-0788418", "2026-04-06", "2026-04-06", "0020 - FALTA", "falta", false),
    ...gerarRegistrosPeriodo("func-106874X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // NADIA MARTINS HEILBUTH (081754X)
    ...gerarRegistrosPeriodo("func-081754X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-081754X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // MARINALVA FERREIRA SANTOS (0866680)
    ...gerarRegistrosPeriodo("func-0866680", "2026-04-07", "2026-04-07", "0538 - Licença Méd. Dispensada da Perícia"),

    // ANA PAULA SOARES DA SILVA GOMES (0929291)
    ...gerarRegistrosPeriodo("func-0929291", "2026-04-01", "2026-04-20", "0029 - FÉRIAS REGULAMENTARES"),
    ...gerarRegistrosPeriodo("func-0929291", "2026-04-22", "2026-04-24", "0538 - Licença Méd. Dispensada da Perícia"),

    // PATRICIA LOPES DA SILVA DE ALMEIDA (0942654)
    ...gerarRegistrosPeriodo("func-0942654", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // GISLANE MENDES PINTO (0953567)
    ...gerarRegistrosPeriodo("func-0953567", "2026-04-10", "2026-04-24", "0516 - Licença Médica GESER"),

    // VANESSA APARECIDA DOS SANTOS LEMOS (0963643)
    ...gerarRegistrosPeriodo("func-0963643", "2026-04-08", "2026-04-10", "0516 - Licença Médica GESER"),

    // LIRIANE DE FREITAS EYER (0964585)
    ...gerarRegistrosPeriodo("func-0964585", "2026-04-29", "2026-04-29", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0964585", "2026-04-01", "2026-04-01", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0964585", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0964585", "2026-04-28", "2026-04-28", "0514 - GREVE"),

    // LEANDRA VIEIRA (0965913)
    ...gerarRegistrosPeriodo("func-0965913", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // EDNEIA ANGELICA GOMES (0967258)
    ...gerarRegistrosPeriodo("func-0967258", "2026-04-10", "2026-04-11", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-04-21", "2026-04-24", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // TALITA MOURA RABELO DE ALMEIDA (1016944)
    ...gerarRegistrosPeriodo("func-1016944", "2026-04-01", "2026-04-27", "0516 - Licença Médica GESER"),

    // SUZETE DUTRA DE SOUZA (1034594)
    ...gerarRegistrosPeriodo("func-1034594", "2026-04-22", "2026-04-23", "0538 - Licença Méd. Dispensada da Perícia"),

    // CLEBER SANTOS GONZAGA (1069096)
    ...gerarRegistrosPeriodo("func-1069096", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // RITA DE CASSIA FERNANDES NEPOMUCENO (1077145)
    ...gerarRegistrosPeriodo("func-1077145", "2026-04-24", "2026-04-24", "0538 - Licença Méd. Dispensada da Perícia"),

    // DEISE NOGUEIRA SOUSA (1078486 / 3148872)
    ...gerarRegistrosPeriodo("func-1078486", "2026-04-01", "2026-04-01", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-04-01", "2026-04-01", "0516 - Licença Médica GESER"),

    // MARIA IRENE DO PORTO PINTO (1107419)
    ...gerarRegistrosPeriodo("func-1107419", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1107419", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (1111459 / 3266263)
    ...gerarRegistrosPeriodo("func-1111459", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-04-29", "2026-04-30", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-04-29", "2026-04-30", "0514 - GREVE"),

    // WANDERSON DOUGLAS DE ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1112994", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1112994", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // ERINILTON GOMES SOARES (1116205)
    ...gerarRegistrosPeriodo("func-1116205", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1116205", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1116205", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // TIAGO JOSE GOMES (1131700)
    ...gerarRegistrosPeriodo("func-1131700", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1131700", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1131700", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // CLAUDIA BARBARA MARQUES BELLO JOSE (1155197)
    ...gerarRegistrosPeriodo("func-1155197", "2026-04-28", "2026-04-30", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1155197", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1155197", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // MARIA RITA TEIXEIRA (1158447)
    ...gerarRegistrosPeriodo("func-1158447", "2026-04-28", "2026-04-28", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1158447", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1163610", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-04-23", "2026-04-24", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-04-14", "2026-04-14", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-04-07", "2026-04-07", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-04-27", "2026-04-28", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-04-01", "2026-04-01", "0516 - Licença Médica GESER"),

    // EDNALVA AMELIA DE JESUS (1176704)
    ...gerarRegistrosPeriodo("func-1176704", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // DARC APARECIDA de OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-04-08", "2026-04-08", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // RONALDO SOARES MENDES JUNIOR (312535X)
    ...gerarRegistrosPeriodo("func-312535X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-04-14", "2026-04-17", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),

    // JARDEL PEREIRA FERNANDES (3131171)
    ...gerarRegistrosPeriodo("func-3131171", "2026-04-10", "2026-04-10", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // GLAUCIENE GONCALVES FERREIRA (3148082)
    ...gerarRegistrosPeriodo("func-3148082", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3148082", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // ELIAS MOISES FERREIRA ROCHA (3152101)
    ...gerarRegistrosPeriodo("func-3152101", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // EUTALIO BARCELOS CAMARGO JUNIOR (3157731)
    ...gerarRegistrosPeriodo("func-3157731", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3157731", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // HENRIQUE MOREIRA PINTO (3184534)
    ...gerarRegistrosPeriodo("func-3184534", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // FERNANDO JUNIO GONCALVES DA COSTA (3232857)
    ...gerarRegistrosPeriodo("func-3232857", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3232857", "2026-04-29", "2026-04-30", "0514 - GREVE"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-04-01", "2026-04-30", "0034 - Licença Maternidade"),

    // LUIS HENRIQUE DE SOUZA BRAZ (328850X)
    ...gerarRegistrosPeriodo("func-328850X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-04-28", "2026-04-30", "0514 - GREVE"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-04-07", "2026-04-07", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),

    // VIVIAN THAISNANDA BERTOLDO LOPES (3295727)
    ...gerarRegistrosPeriodo("func-3295727", "2026-04-27", "2026-04-27", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-04-29", "2026-04-30", "0514 - GREVE"),

    // TAIS GOMES DE OLIVEIRA FREITAS (3299609)
    ...gerarRegistrosPeriodo("func-3299609", "2026-04-16", "2026-04-16", "0569 - PARALISAÇÃO"),
  ];
}
