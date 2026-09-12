import { Registro } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE MAIO DE 2026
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
      id: `reg-may26-${funcId}-${dataStr}-${i}`,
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

export function getRegistrosMaio2026(): Registro[] {
  return [
    // AGDA ELISA NUNES COSTA (0459074)
    ...gerarRegistrosPeriodo("func-0459074", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0459074", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // ANGELA PINTO DOS SANTOS (0499092)
    ...gerarRegistrosPeriodo("func-0499092", "2026-05-01", "2026-05-01", "AP - Aposentadoria"),

    // CLAUDIO RODRIGUES LIMA (0700642)
    ...gerarRegistrosPeriodo("func-0700642", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // LILIANE ARAUJO NICOLAU REIS (0782673)
    ...gerarRegistrosPeriodo("func-0782673", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-05-04", "2026-05-08", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-05-04", "2026-05-04", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0795368", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0795368", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0795368", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0795686", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0795686", "2026-05-05", "2026-05-05", "0569 - PARALISAÇÃO"),

    // LILIANA PINTO DOS SANTOS (079745X)
    ...gerarRegistrosPeriodo("func-079745X", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),

    // NADIA MARTINS HEILBUTH (081754X)
    ...gerarRegistrosPeriodo("func-081754X", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-081754X", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),

    // DELZA DOS SANTOS GONCALVES (0839233 / 1123562)
    ...gerarRegistrosPeriodo("func-0839233", "2026-05-28", "2026-05-28", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0839233", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),
    ...gerarRegistrosPeriodo("func-1123562", "2026-05-28", "2026-05-28", "0538 - Licença Méd. Dispensada da Perícia"),

    // MARINALVA FERREIRA SANTOS (0866680)
    ...gerarRegistrosPeriodo("func-0866680", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // PATRICIA LOPES DA SILVA DE ALMEIDA (0942654)
    ...gerarRegistrosPeriodo("func-0942654", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0942654", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-0942654", "2026-05-11", "2026-05-11", "0569 - PARALISAÇÃO"),

    // GISLANE MENDES PINTO (0953567)
    ...gerarRegistrosPeriodo("func-0953567", "2026-05-01", "2026-05-09", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-0953567", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),

    // VANESSA APARECIDA DOS SANTOS LEMOS (0963643)
    ...gerarRegistrosPeriodo("func-0963643", "2026-05-06", "2026-05-07", "0516 - Licença Médica GESER"),

    // LIRIANE DE FREITAS EYER (0964585)
    ...gerarRegistrosPeriodo("func-0964585", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // EDNEIA ANGELICA GOMES (0967258)
    ...gerarRegistrosPeriodo("func-0967258", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0967258", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // TATIANE APARECIDA NOGUEIRA SOARES (0981293)
    ...gerarRegistrosPeriodo("func-0981293", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // MARIANA DE MORAIS LOPES (0996231)
    ...gerarRegistrosPeriodo("func-0996231", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // GLICIANE PRISCILA FREITAS MOTA DE SOUZA (1013716)
    ...gerarRegistrosPeriodo("func-1013716", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1013716", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // TALITA MOURA RABELO DE ALMEIDA (1016944)
    ...gerarRegistrosPeriodo("func-1016944", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),
    ...gerarRegistrosPeriodo("func-1016944", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),

    // SUZETE DUTRA DE SOUZA (1034594)
    ...gerarRegistrosPeriodo("func-1034594", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1034594", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // LILIANA PINTO DOS SANTOS (1046525)
    ...gerarRegistrosPeriodo("func-1046525", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1046525", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // PATRICIA DE OLIVEIRA ALVES (1046703)
    ...gerarRegistrosPeriodo("func-1046703", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1046703", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // SONIA PATRICIA TEIXEIRA DOS SANTOS MOREIRA (1060153)
    ...gerarRegistrosPeriodo("func-1060153", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),

    // CLEBER SANTOS GONZAGA (1069096)
    ...gerarRegistrosPeriodo("func-1069096", "2026-05-21", "2026-05-22", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1069096", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1069096", "2026-05-13", "2026-05-14", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1069096", "2026-05-19", "2026-05-20", "0514 - GREVE"),

    // DEISE NOGUEIRA SOUSA (1078486 / 3148872)
    ...gerarRegistrosPeriodo("func-1078486", "2026-05-27", "2026-05-31", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1078486", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-05-27", "2026-05-31", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // IANNA OLIVEIRA PEREIRA ARDISSON (1096492)
    ...gerarRegistrosPeriodo("func-1096492", "2026-05-01", "2026-05-01", "EXO - Exoneração"),

    // AMARILDA APARECIDA GOMES SILVA (1102492)
    ...gerarRegistrosPeriodo("func-1102492", "2026-05-11", "2026-05-11", "1121 - Doação de Sangue"),
    ...gerarRegistrosPeriodo("func-1102492", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1102492", "2026-05-06", "2026-05-08", "0514 - GREVE"),

    // MARIA IRENE DO PORTO PINTO (1107419)
    ...gerarRegistrosPeriodo("func-1107419", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (1111459 / 3266263)
    ...gerarRegistrosPeriodo("func-1111459", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-05-04", "2026-05-08", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // WANDERSON DOUGLAS DE ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1112994", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),

    // ERINILTON GOMES SOARES (1116205)
    ...gerarRegistrosPeriodo("func-1116205", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1116205", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1116205", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1116205", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // ALEXANDER DIEGO DA SILVA (111699X)
    ...gerarRegistrosPeriodo("func-111699X", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-111699X", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-111699X", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-111699X", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // AMANDA CAMILA SOARES (1121047)
    ...gerarRegistrosPeriodo("func-1121047", "2026-05-26", "2026-05-28", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1121047", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // TIAGO JOSE GOMES (1131700)
    ...gerarRegistrosPeriodo("func-1131700", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1131700", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1131700", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1131700", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // CLAUDIA BARBARA MARQUES BELLO JOSE (1155197)
    ...gerarRegistrosPeriodo("func-1155197", "2026-05-01", "2026-05-31", "0516 - Licença Médica GESER"),

    // MARIA RITA TEIXEIRA (1158447)
    ...gerarRegistrosPeriodo("func-1158447", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1158447", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1163610", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1163610", "2026-05-11", "2026-05-15", "0514 - GREVE"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-05-18", "2026-05-18", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-05-04", "2026-05-06", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // MONICA APARECIDA ALVES (1175155)
    ...gerarRegistrosPeriodo("func-1175155", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1175155", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // EDNALVA AMELIA DE JESUS (1176704)
    ...gerarRegistrosPeriodo("func-1176704", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1176704", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1176704", "2026-05-05", "2026-05-05", "1001 - Atrasos", "atraso", false, 100),
    ...gerarRegistrosPeriodo("func-1176704", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // DARC APARECIDA de OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // GUILHERME EMANUEL SILVA E COTA (1186238)
    ...gerarRegistrosPeriodo("func-1186238", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1186238", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // RONALDO SOARES MENDES JUNIOR (312535X)
    ...gerarRegistrosPeriodo("func-312535X", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-312535X", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // JARDEL PEREIRA FERNANDES (3131171)
    ...gerarRegistrosPeriodo("func-3131171", "2026-05-25", "2026-05-26", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3131171", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // GLAUCIENE GONCALVES FERREIRA (3148082)
    ...gerarRegistrosPeriodo("func-3148082", "2020-05-20", "2020-05-20", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3148082", "2026-05-24", "2026-05-30", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3148082", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // ELIAS MOISES FERREIRA ROCHA (3152101)
    ...gerarRegistrosPeriodo("func-3152101", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3152101", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // EUTALIO BARCELOS CAMARGO JUNIOR (3157731)
    ...gerarRegistrosPeriodo("func-3157731", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3157731", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),

    // HENRIQUE MOREIRA PINTO (3184534)
    ...gerarRegistrosPeriodo("func-3184534", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // FERNANDO JUNIO GONCALVES DA COSTA (3232857)
    ...gerarRegistrosPeriodo("func-3232857", "2026-05-25", "2026-05-26", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3232857", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3232857", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3232857", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // SAMARA OLIVEIRA HONORIO (3249512)
    ...gerarRegistrosPeriodo("func-3249512", "2026-05-28", "2026-05-28", "Consulta/exame sem compensação", "falta", true, 120),
    ...gerarRegistrosPeriodo("func-3249512", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-05-01", "2026-05-31", "0034 - Licença Maternidade"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (3266263)
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // LUIS HENRIQUE DE SOUZA BRAZ (328850X)
    ...gerarRegistrosPeriodo("func-328850X", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-05-11", "2026-05-15", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-328850X", "2026-05-04", "2026-05-08", "0514 - GREVE"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-27", "2026-05-27", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-28", "2026-05-28", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-29", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-05-25", "2026-05-29", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3291659", "2026-05-18", "2026-05-22", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-3291659", "2026-05-13", "2026-05-15", "0514 - GREVE"),

    // VIVIAN THAISNANDA BERTOLDO LOPES (3295727)
    ...gerarRegistrosPeriodo("func-3295727", "2026-05-14", "2026-05-14", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-05-04", "2026-05-11", "0514 - GREVE"),

    // TAIS GOMES DE OLIVEIRA FREITAS (3299609)
    ...gerarRegistrosPeriodo("func-3299609", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3299609", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),

    // SANDRA FERNANDES ALVARENGA (3299846)
    ...gerarRegistrosPeriodo("func-3299846", "2026-05-26", "2026-05-26", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3299846", "2026-05-07", "2026-05-07", "1305 - INTERRUPÇÃO - FALTA DE ÁGUA"),
  ];
}
