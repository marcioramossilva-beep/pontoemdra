import { Registro } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE MARÇO DE 2026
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
      id: `reg-mar26-${funcId}-${dataStr}-${i}`,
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

export function getRegistrosMarco2026(): Registro[] {
  return [
    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-03-09", "2026-03-11", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-03-20", "2026-03-20", "0520 - FOLGA SERVIÇO ELEITORAL"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-03-19", "2026-03-19", "0520 - FOLGA SERVIÇO ELEITORAL"),
    ...gerarRegistrosPeriodo("func-078448X", "2026-03-23", "2026-03-23", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-03-27", "2026-03-27", "1001 - Atrasos", "atraso", false, 120),
    ...gerarRegistrosPeriodo("func-106874X", "2026-03-20", "2026-03-20", "1001 - Atrasos", "atraso", false, 30),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-03-04", "2026-03-17", "0516 - Licença Médica GESER"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // ANA PAULA SOARES DA SILVA GOMES (0929291)
    ...gerarRegistrosPeriodo("func-0929291", "2026-03-16", "2026-03-31", "0029 - FÉRIAS REGULAMENTARES"),

    // MARIANA DE MORAIS LOPES (0996231)
    ...gerarRegistrosPeriodo("func-0996231", "2026-03-15", "2026-03-29", "0516 - Licença Médica GESER"),

    // GLICIANE PRISCILA FREITAS MOTA DE SOUZA (1013716)
    ...gerarRegistrosPeriodo("func-1013716", "2026-03-17", "2026-03-17", "0538 - Licença Méd. Dispensada da Perícia"),

    // TALITA MOURA RABELO DE ALMEIDA (1016944)
    ...gerarRegistrosPeriodo("func-1016944", "2026-03-29", "2026-03-31", "0516 - Licença Médica GESER"),

    // SIMONE CRISTINA DA COSTA VALLORY (1028748)
    ...gerarRegistrosPeriodo("func-1028748", "2026-03-02", "2026-03-06", "0029 - FÉRIAS REGULAMENTARES"),

    // CLEBER SANTOS GONZAGA (1069096)
    ...gerarRegistrosPeriodo("func-1069096", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // DEISE NOGUEIRA SOUSA (1078486 / 3148872)
    ...gerarRegistrosPeriodo("func-1078486", "2026-03-17", "2026-03-17", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1078486", "2026-03-24", "2026-03-31", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-03-17", "2026-03-17", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3148872", "2026-03-24", "2026-03-31", "0516 - Licença Médica GESER"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-1109977", "2026-03-27", "2026-03-27", "0020 - FALTA", "falta", false),
    ...gerarRegistrosPeriodo("func-1109977", "2026-03-25", "2026-03-25", "0020 - FALTA", "falta", false),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (1111459 / 3266263)
    ...gerarRegistrosPeriodo("func-1111459", "2026-03-25", "2026-03-25", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1111459", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-03-25", "2026-03-25", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3266263", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // WANDERSON DOUGLAS DE ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-03-20", "2026-03-20", "0538 - Licença Méd. Dispensada da Perícia"),

    // ERINILTON GOMES SOARES (1116205)
    ...gerarRegistrosPeriodo("func-1116205", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // TIAGO JOSE GOMES (1131700)
    ...gerarRegistrosPeriodo("func-1131700", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // CLAUDIA BARBARA MARQUES BELLO JOSE (1155197)
    ...gerarRegistrosPeriodo("func-1155197", "2026-03-02", "2026-03-03", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1155197", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // MARIA RITA TEIXEIRA (1158447)
    ...gerarRegistrosPeriodo("func-1158447", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-03-01", "2026-03-11", "0516 - Licença Médica GESER"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-03-30", "2026-03-31", "0516 - Licença Médica GESER"),

    // EDNALVA AMELIA DE JESUS (1176704)
    ...gerarRegistrosPeriodo("func-1176704", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // DARC APARECIDA de OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-03-09", "2026-03-11", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-03-23", "2026-03-23", "0520 - FOLGA SERVIÇO ELEITORAL"),
    ...gerarRegistrosPeriodo("func-1182232", "2026-03-20", "2026-03-20", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // GUILHERME EMANUEL SILVA E COTA (1186238)
    ...gerarRegistrosPeriodo("func-1186238", "2026-03-10", "2026-03-10", "0538 - Licença Méd. Dispensada da Perícia"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // DANIELA VIEIRA PAES (3124779)
    ...gerarRegistrosPeriodo("func-3124779", "2026-03-17", "2026-03-17", "0538 - Licença Méd. Dispensada da Perícia"),

    // RONALDO SOARES MENDES JUNIOR (312535X)
    ...gerarRegistrosPeriodo("func-312535X", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-03-31", "2026-03-31", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3131155", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // JARDEL PEREIRA FERNANDES (3131171)
    ...gerarRegistrosPeriodo("func-3131171", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // ELIAS MOISES FERREIRA ROCHA (3152101)
    ...gerarRegistrosPeriodo("func-3152101", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // EUTALIO BARCELOS CAMARGO JUNIOR (3157731)
    ...gerarRegistrosPeriodo("func-3157731", "2026-03-09", "2026-03-09", "1001 - Atrasos", "atraso", false, 30),

    // MARGARETH MARTINS DE SOUZA SILVA (3215839)
    ...gerarRegistrosPeriodo("func-3215839", "2026-03-31", "2026-03-31", "RESC EST - Rescisão de Estágio"),

    // FERNANDO JUNIO GONCALVES DA COSTA (3232857)
    ...gerarRegistrosPeriodo("func-3232857", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-03-01", "2026-03-31", "0034 - Licença Maternidade"),

    // JANAINA ROCHA CHAVES (3272352)
    ...gerarRegistrosPeriodo("func-3272352", "2026-03-20", "2026-03-20", "RESC EST - Rescisão de Estágio"),

    // LUIS HENRIQUE DE SOUZA BRAZ (328850X)
    ...gerarRegistrosPeriodo("func-328850X", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-03-31", "2026-03-31", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-328945X", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-03-18", "2026-03-18", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3291659", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // VIVIAN THAISNANDA BERTOLDO LOPES (3295727)
    ...gerarRegistrosPeriodo("func-3295727", "2026-03-10", "2026-03-10", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-03-17", "2026-03-20", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // TAIS GOMES DE OLIVEIRA FREITAS (3299609)
    ...gerarRegistrosPeriodo("func-3299609", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),

    // SANDRA FERNANDES ALVARENGA (3299846)
    ...gerarRegistrosPeriodo("func-3299846", "2026-03-11", "2026-03-11", "0569 - PARALISAÇÃO"),
  ];
}
