import { Registro, Funcionario } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE JULHO DE 2026
 */

function gerarRegistrosPeriodo(
  funcId: string,
  dataInicio: string, // AAAA-MM-DD
  dataFim: string, // AAAA-MM-DD
  observacaoBase: string,
  tipo: Registro["tipo"] = "falta",
  abonada: boolean = true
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
      id: `reg-jul26-${funcId}-${dataStr}-${i}`,
      funcionarioId: funcId,
      tipo,
      data: dataStr,
      minutos: null,
      abonada,
      observacao: obs,
      origem: "planilha",
      criadoEm: "2026-09-09T16:50:00.000Z",
      excluidoEm: null,
    });
  }

  return regs;
}

export function getRegistrosJulho2026(): Registro[] {
  const registros: Registro[] = [
    // AGDA ELISA NUNES COSTA (0459074)
    ...gerarRegistrosPeriodo("func-0459074", "2026-07-20", "2026-07-20", "PARALISAÇÃO REPOSTA (REPONDO 26/05/26)"),
    ...gerarRegistrosPeriodo("func-0459074", "2026-07-17", "2026-07-17", "PARALISAÇÃO REPOSTA (REPONDO 05/05/26)"),
    ...gerarRegistrosPeriodo("func-0459074", "2026-07-16", "2026-07-16", "PARALISAÇÃO REPOSTA (REPONDO 16/04/26)"),

    // CLAUDIO RODRIGUES LIMA (0700642)
    ...gerarRegistrosPeriodo("func-0700642", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA (FALTA DE ÁGUA)"),
    ...gerarRegistrosPeriodo("func-0700642", "2026-07-09", "2026-07-10", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // MARCIO RAMOS DA SILVA (0741837)
    ...gerarRegistrosPeriodo("func-0741837", "2026-07-20", "2026-07-31", "0029 - FÉRIAS REGULAMENTARES"),

    // LILIANE ARAUJO NICOLAU REIS (0782673)
    ...gerarRegistrosPeriodo("func-0782673", "2026-07-06", "2026-07-08", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA (Repondo paralisação)"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-07-09", "2026-07-09", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA (Repondo paralisação)"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-07-14", "2026-07-15", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-07-21", "2026-07-21", "PARALISAÇÃO REPOSTA (REPONDO 26/05/2026)"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-07-01", "2026-07-31", "0516 - Licença Médica GESER"),

    // LILIANA PINTO DOS SANTOS (079745X)
    ...gerarRegistrosPeriodo("func-079745X", "2026-07-17", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-079745X", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // NADIA MARTINS HEILBUTH (081754X)
    ...gerarRegistrosPeriodo("func-081754X", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-081754X", "2026-07-20", "2026-07-21", "PARALISAÇÃO REPOSTA"),

    // DELZA DOS SANTOS GONCALVES (0839233)
    ...gerarRegistrosPeriodo("func-0839233", "2026-07-06", "2026-07-07", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0839233", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // MARINALVA FERREIRA SANTOS (0866680)
    ...gerarRegistrosPeriodo("func-0866680", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // PATRICIA LOPES DA SILVA DE ALMEIDA (0942654)
    ...gerarRegistrosPeriodo("func-0942654", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-0942654", "2026-07-20", "2026-07-21", "PARALISAÇÃO REPOSTA"),

    // VANESSA APARECIDA DOS SANTOS LEMOS (0963643)
    ...gerarRegistrosPeriodo("func-0963643", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // LIRIANE DE FREITAS EYER (0964585)
    ...gerarRegistrosPeriodo("func-0964585", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // EDNEIA ANGELICA GOMES (0967258)
    ...gerarRegistrosPeriodo("func-0967258", "2026-07-13", "2026-07-15", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // TATIANE APARECIDA NOGUEIRA SOARES (0981293)
    ...gerarRegistrosPeriodo("func-0981293", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // MARIANA DE MORAIS LOPES (0996231)
    ...gerarRegistrosPeriodo("func-0996231", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // SILVANIA FELIX (101173X)
    ...gerarRegistrosPeriodo("func-101173X", "2026-07-01", "2026-07-03", "0029 - FÉRIAS REGULAMENTARES"),

    // GLICIANE PRISCILA FREITAS MOTA DE SOUZA (1013716)
    ...gerarRegistrosPeriodo("func-1013716", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // TALITA MOURA RABELO DE ALMEIDA (1016944)
    ...gerarRegistrosPeriodo("func-1016944", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // SIMONE CRISTINA DA COSTA VALLORY (1028748)
    ...gerarRegistrosPeriodo("func-1028748", "2026-07-20", "2026-07-31", "0029 - FÉRIAS REGULAMENTARES"),

    // SUZETE DUTRA DE SOUZA (1034594)
    ...gerarRegistrosPeriodo("func-1034594", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // LILIANA PINTO DOS SANTOS (1046525)
    ...gerarRegistrosPeriodo("func-1046525", "2026-07-16", "2026-07-16", "PARALISAÇÃO REPOSTA"),

    // PATRICIA DE OLIVEIRA ALVES (1046703)
    ...gerarRegistrosPeriodo("func-1046703", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // SONIA PATRICIA TEIXEIRA DOS SANTOS MOREIRA (1060153)
    ...gerarRegistrosPeriodo("func-1060153", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // KELLY DE SOUZA SILVA (106874X)
    ...gerarRegistrosPeriodo("func-106874X", "2026-07-14", "2026-07-15", "0538 - Licença Méd. Dispensada da Perícia"),

    // CLEBER SANTOS GONZAGA (1069096)
    ...gerarRegistrosPeriodo("func-1069096", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-1069096", "2026-07-20", "2026-07-24", "PARALISAÇÃO / GREVE REPOSTA"),

    // DEISE NOGUEIRA SOUSA (1078486)
    ...gerarRegistrosPeriodo("func-1078486", "2026-07-14", "2026-07-16", "Licença Méd. / PARALISAÇÃO REPOSTA"),

    // ELISA AUGUSTO BARBOSA RIBEIRO (1096220 / 1186041)
    ...gerarRegistrosPeriodo("func-1096220", "2026-07-06", "2026-07-17", "0029 - FÉRIAS REGULAMENTARES"),

    // AMARILDA APARECIDA GOMES SILVA (1102492)
    ...gerarRegistrosPeriodo("func-1102492", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // MARIA IRENE DO PORTO PINTO (1107419)
    ...gerarRegistrosPeriodo("func-1107419", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (1111459)
    ...gerarRegistrosPeriodo("func-1111459", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // WANDERSON DOUGLAS de ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-1112994", "2026-07-21", "2026-07-23", "1304 - GREVE REPOSTA"),

    // ERINILTON GOMES SOARES (1116205)
    ...gerarRegistrosPeriodo("func-1116205", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // ALEXANDER DIEGO DA SILVA (111699X)
    ...gerarRegistrosPeriodo("func-111699X", "2026-07-05", "2026-07-11", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-111699X", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // AMANDA CAMILA SOARES (1121047)
    ...gerarRegistrosPeriodo("func-1121047", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // TIAGO JOSE GOMES (1131700)
    ...gerarRegistrosPeriodo("func-1131700", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // FABIOLA CRISTINA SANTOS COSTA (1141293)
    ...gerarRegistrosPeriodo("func-1141293", "2026-07-20", "2026-07-31", "0029 - FÉRIAS REGULAMENTARES"),

    // CLAUDIA BARBARA MARQUES BELLO JOSE (1155197)
    ...gerarRegistrosPeriodo("func-1155197", "2026-07-01", "2026-07-31", "0516 - Licença Médica GESER"),

    // MARIA RITA TEIXEIRA (1158447)
    ...gerarRegistrosPeriodo("func-1158447", "2026-07-16", "2026-07-21", "PARALISAÇÃO REPOSTA"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-07-02", "2026-07-03", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1163610", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-1163610", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-07-01", "2026-07-31", "0034 - Licença Maternidade"),

    // MONICA APARECIDA ALVES (1175155)
    ...gerarRegistrosPeriodo("func-1175155", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // EDNALVA AMELIA DE JESUS (1176704)
    ...gerarRegistrosPeriodo("func-1176704", "2026-07-16", "2026-07-22", "PARALISAÇÃO REPOSTA"),

    // DARC APARECIDA DE OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-07-09", "2026-07-09", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // GUILHERME EMANUEL SILVA E COTA (1186238)
    ...gerarRegistrosPeriodo("func-1186238", "2026-07-01", "2026-07-15", "582 - Licença Paternidade"),
    ...gerarRegistrosPeriodo("func-1186238", "2026-07-16", "2026-07-17", "INTERRUPÇÃO / PARALISAÇÃO REPOSTA"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // RONALDO SOARES MENDES JUNIOR (312535X)
    ...gerarRegistrosPeriodo("func-312535X", "2026-07-27", "2026-07-31", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-07-16", "2026-07-20", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-07-21", "2026-07-31", "1304 - GREVE REPOSTA"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-07-08", "2026-07-11", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // JARDEL PEREIRA FERNANDES (3131171)
    ...gerarRegistrosPeriodo("func-3131171", "2026-07-13", "2026-07-16", "Licença Méd. / PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-07-17", "2026-07-22", "PARALISAÇÃO REPOSTA"),

    // FABIOLA CRISTINA SANTOS COSTA (3147914)
    ...gerarRegistrosPeriodo("func-3147914", "2026-07-20", "2026-07-31", "0029 - FÉRIAS REGULAMENTARES"),

    // GLAUCIENE GONCALVES FERREIRA (3148082)
    ...gerarRegistrosPeriodo("func-3148082", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3148082", "2026-07-20", "2026-07-20", "1306 - INTERRUPÇÃO REPOSTA"),

    // DEISE NOGUEIRA SOUSA (3148872)
    ...gerarRegistrosPeriodo("func-3148872", "2026-07-14", "2026-07-16", "Licença Méd. / INTERRUPÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-07-17", "2026-07-17", "PARALISAÇÃO REPOSTA"),

    // ELIAS MOISES FERREIRA ROCHA (3152101)
    ...gerarRegistrosPeriodo("func-3152101", "2026-07-16", "2026-07-20", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-07-21", "2026-07-31", "1304 - GREVE REPOSTA"),

    // EUTALIO BARCELOS CAMARGO JUNIOR (3157731)
    ...gerarRegistrosPeriodo("func-3157731", "2026-07-03", "2026-07-04", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3157731", "2026-07-16", "2026-07-21", "PARALISAÇÃO REPOSTA"),

    // HENRIQUE MOREIRA PINTO (3184534)
    ...gerarRegistrosPeriodo("func-3184534", "2026-07-16", "2026-07-16", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // FERNANDO JUNIO GONCALVES DA COSTA (3232857)
    ...gerarRegistrosPeriodo("func-3232857", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3232857", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // SAMARA OLIVEIRA HONORIO (3249512)
    ...gerarRegistrosPeriodo("func-3249512", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-07-01", "2026-07-31", "0533 - Licença Mat. Prorrogação"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (3266263)
    ...gerarRegistrosPeriodo("func-3266263", "2026-07-16", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-07-20", "2026-07-31", "1304 - GREVE REPOSTA"),

    // LUIS HENRIQUE DE SOUZA BRAZ (328850X)
    ...gerarRegistrosPeriodo("func-328850X", "2026-07-16", "2026-07-20", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-07-21", "2026-07-31", "1304 - GREVE REPOSTA"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-07-17", "2026-07-17", "FGA - FALTA GREVE ASSUMIDA", "falta", false),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-07-01", "2026-07-03", "0538 - Licença Méd. Dispensada da Perícia"),

    // VIVIAN THAISNANDA BERTOLDO LOPES (3295727)
    ...gerarRegistrosPeriodo("func-3295727", "2026-07-16", "2026-07-20", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-07-21", "2026-07-31", "1304 - GREVE REPOSTA"),

    // TAIS GOMES DE OLIVEIRA FREITAS (3299609)
    ...gerarRegistrosPeriodo("func-3299609", "2026-07-20", "2026-07-20", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3299609", "2026-07-16", "2026-07-16", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3299609", "2026-07-17", "2026-07-17", "1306 - INTERRUPÇÃO REPOSTA"),

    // SANDRA FERNANDES ALVARENGA (3299846)
    ...gerarRegistrosPeriodo("func-3299846", "2026-07-17", "2026-07-17", "PARALISAÇÃO REPOSTA"),
    ...gerarRegistrosPeriodo("func-3299846", "2026-07-16", "2026-07-16", "1306 - INTERRUPÇÃO REPOSTA"),
  ];

  return registros;
}
