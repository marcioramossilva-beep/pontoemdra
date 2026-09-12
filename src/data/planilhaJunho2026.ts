import { Registro } from "../types";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 09/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE JUNHO DE 2026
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

    // Ignora finais de semana para registros de greve/trabalho se necessário, 
    // mas aqui seguimos a literalidade da planilha
    const dayOfWeek = cur.getUTCDay();
    // 0 = Domingo, 6 = Sábado. Planilhas escolares costumam focar em dias úteis 
    // exceto se houver evento. Greves geralmente são contadas em dias úteis.
    // Para simplificar e manter a fidelidade ao OCR que diz "01/06 a 10/06", geramos todos.

    const obs = diffDays > 1 ? `${observacaoBase} (dia ${i + 1} de ${diffDays})` : observacaoBase;

    regs.push({
      id: `reg-jun26-${funcId}-${dataStr}-${i}`,
      funcionarioId: funcId,
      tipo,
      data: dataStr,
      minutos,
      abonada,
      observacao: obs,
      origem: "planilha",
      criadoEm: "2026-09-09T16:52:00.000Z",
      excluidoEm: null,
    });
  }

  return regs;
}

export function getRegistrosJunho2026(): Registro[] {
  const registros: Registro[] = [
    // LILIANE ARAUJO NICOLAU REIS (0782673)
    ...gerarRegistrosPeriodo("func-0782673", "2026-06-01", "2026-06-10", "0514 - GREVE"),
    ...gerarRegistrosPeriodo("func-0782673", "2026-06-30", "2026-06-30", "1001 - Atrasos", "atraso", false, 10),

    // DARC APARECIDA DE OLIVEIRA SILVA (078448X)
    ...gerarRegistrosPeriodo("func-078448X", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // KELLY DE SOUZA SILVA (0788418 / 106874X)
    ...gerarRegistrosPeriodo("func-0788418", "2026-06-30", "2026-06-30", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0788418", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // SIRLEI DE SOUZA FRANCA (0795368)
    ...gerarRegistrosPeriodo("func-0795368", "2026-06-19", "2026-06-19", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // CLAUDIA DE MORAES FAUSTINO BARROS (0795686)
    ...gerarRegistrosPeriodo("func-0795686", "2026-06-23", "2026-06-30", "0516 - Licença Médica GESER"),

    // LILIANA PINTO DOS SANTOS (079745X)
    ...gerarRegistrosPeriodo("func-079745X", "2026-06-29", "2026-06-30", "0538 - Licença Méd. Dispensada da Perícia"),

    // MICHELLE GONCALVES DE MELO (0811347)
    ...gerarRegistrosPeriodo("func-0811347", "2026-06-29", "2026-06-29", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // PATRICIA LOPES DA SILVA DE ALMEIDA (0942654)
    ...gerarRegistrosPeriodo("func-0942654", "2026-06-16", "2026-06-16", "0538 - Licença Méd. Dispensada da Perícia"),

    // LEANDRA VIEIRA (0965913)
    ...gerarRegistrosPeriodo("func-0965913", "2026-06-25", "2026-06-25", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-0965913", "2026-06-18", "2026-06-18", "0538 - Licença Méd. Dispensada da Perícia"),

    // EDNEIA ANGELICA GOMES (0967258)
    ...gerarRegistrosPeriodo("func-0967258", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // TATIANE APARECIDA NOGUEIRA SOARES (0981293)
    ...gerarRegistrosPeriodo("func-0981293", "2026-06-11", "2026-06-12", "0538 - Licença Méd. Dispensada da Perícia"),

    // SILVANIA FELIX (101173X)
    ...gerarRegistrosPeriodo("func-101173X", "2026-06-22", "2026-06-30", "0029 - FÉRIAS REGULAMENTARES"),

    // GLICIANE PRISCILA FREITAS MOTA DE SOUZA (1013716)
    ...gerarRegistrosPeriodo("func-1013716", "2026-06-03", "2026-06-03", "0538 - Licença Méd. Dispensada da Perícia"),

    // TALITA MOURA RABELO DE ALMEIDA (1016944)
    ...gerarRegistrosPeriodo("func-1016944", "2026-06-18", "2026-06-18", "0538 - Licença Méd. Dispensada da Perícia"),

    // LILIANA PINTO DOS SANTOS (1046525)
    ...gerarRegistrosPeriodo("func-1046525", "2026-06-29", "2026-06-30", "0538 - Licença Méd. Dispensada da Perícia"),

    // PATRICIA de OLIVEIRA ALVES (1046703)
    ...gerarRegistrosPeriodo("func-1046703", "2026-06-13", "2026-06-19", "0523 - Núpcias"),
    ...gerarRegistrosPeriodo("func-1046703", "2026-06-12", "2026-06-12", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // KELLY DE SOUZA SILVA (106874X)
    ...gerarRegistrosPeriodo("func-106874X", "2026-06-09", "2026-06-09", "0520 - FOLGA SERVIÇO ELEITORAL"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-06-30", "2026-06-30", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-106874X", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // DEISE NOGUEIRA SOUSA (1078486)
    ...gerarRegistrosPeriodo("func-1078486", "2026-06-01", "2026-06-10", "0516 - Licença Médica GESER"),

    // CAROLINA VILAS BOAS (1109977)
    ...gerarRegistrosPeriodo("func-1109977", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (1111459)
    ...gerarRegistrosPeriodo("func-1111459", "2026-06-01", "2026-06-08", "0514 - GREVE"),

    // WANDERSON DOUGLAS DE ALMEIDA DIAS (1112994)
    ...gerarRegistrosPeriodo("func-1112994", "2026-06-29", "2026-06-29", "0520 - FOLGA SERVIÇO ELEITORAL"),

    // ERINILTON GOMES SOARES (1116205)
    ...gerarRegistrosPeriodo("func-1116205", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // ALEXANDER DIEGO DA SILVA (111699X)
    ...gerarRegistrosPeriodo("func-111699X", "2026-06-02", "2026-06-03", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-111699X", "2026-06-08", "2026-06-10", "0514 - GREVE"),

    // TIAGO JOSE GOMES (1131700)
    ...gerarRegistrosPeriodo("func-1131700", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // CLAUDIA BARBARA MARQUES BELLO JOSE (1155197)
    ...gerarRegistrosPeriodo("func-1155197", "2026-06-27", "2026-06-30", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1155197", "2026-06-01", "2026-06-26", "0516 - Licença Médica GESER"),

    // WANIA DE MEDEIROS FIOREZE ARAUJO (1163610)
    ...gerarRegistrosPeriodo("func-1163610", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // MORGANA DORNELAS VIEIRA ANDRADE ROCHA (1175112)
    ...gerarRegistrosPeriodo("func-1175112", "2026-06-15", "2026-06-15", "0516 - Licença Médica GESER"),
    ...gerarRegistrosPeriodo("func-1175112", "2026-06-25", "2026-06-30", "0034 - Licença Maternidade"),

    // MONICA APARECIDA ALVES (1175155)
    ...gerarRegistrosPeriodo("func-1175155", "2026-06-11", "2026-06-11", "0538 - Licença Méd. Dispensada da Perícia"),

    // DARC APARECIDA de OLIVEIRA SILVA (1182232)
    ...gerarRegistrosPeriodo("func-1182232", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // GUILHERME EMANUEL SILVA E COTA (1186238)
    ...gerarRegistrosPeriodo("func-1186238", "2026-06-26", "2026-06-30", "582 - Licença Paternidade"),

    // DALILA JANE DA SILVA SANTOS (1186289)
    ...gerarRegistrosPeriodo("func-1186289", "2026-06-15", "2026-06-15", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-1186289", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // DANIELA VIEIRA PAES (3124779)
    ...gerarRegistrosPeriodo("func-3124779", "2026-06-22", "2026-06-24", "0516 - Licença Médica GESER"),

    // RONALDO SOARES MENDES JUNIOR (312535X)
    ...gerarRegistrosPeriodo("func-312535X", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // MARCIA APARECIDA SILVA (3131155)
    ...gerarRegistrosPeriodo("func-3131155", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // JARDEL PEREIRA FERNANDES (3131171)
    ...gerarRegistrosPeriodo("func-3131171", "2026-06-26", "2026-06-26", "0538 - Licença Méd. Dispensada da Perícia"),

    // GLAUCIENE GONCALVES FERREIRA (3148082)
    ...gerarRegistrosPeriodo("func-3148082", "2026-06-16", "2026-06-17", "0516 - Licença Médica GESER"),

    // DEISE NOGUEIRA SOUSA (3148872)
    ...gerarRegistrosPeriodo("func-3148872", "2026-06-01", "2026-06-01", "0516 - Licença Médica GESER"),

    // ELIAS MOISES FERREIRA ROCHA (3152101)
    ...gerarRegistrosPeriodo("func-3152101", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // HENRIQUE MOREIRA PINTO (3184534)
    ...gerarRegistrosPeriodo("func-3184534", "2026-06-22", "2026-06-23", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3184534", "2026-06-01", "2026-06-10", "0514 - GREVE"),

    // MARIA APARECIDA ALVES (3230935)
    ...gerarRegistrosPeriodo("func-3230935", "2026-06-30", "2026-06-30", "0538 - Licença Méd. Dispensada da Perícia"),

    // FRANCIELE BARBOSA DOS SANTOS (3255563)
    ...gerarRegistrosPeriodo("func-3255563", "2026-06-01", "2026-06-12", "0034 - Licença Maternidade"),
    ...gerarRegistrosPeriodo("func-3255563", "2026-06-13", "2026-06-30", "0533 - Licença Mat. Prorrogação"),

    // DEBORA ALVES SANTOS FERREIRA RIBEIRO (3266263)
    ...gerarRegistrosPeriodo("func-3266263", "2026-06-01", "2026-06-08", "0514 - GREVE"),

    // LUANA CONCEICAO DIAS DA SILVA (3278245)
    ...gerarRegistrosPeriodo("func-3278245", "2026-06-29", "2026-06-30", "AT MED/EST - Atestado Médico de Estagiário"),

    // JAQUELINE FELISBERTO ARAUJO (328945X)
    ...gerarRegistrosPeriodo("func-328945X", "2026-06-01", "2026-06-01", "0514 - GREVE"),

    // HELENICE DE LIMA AMORIM REIS (3291659)
    ...gerarRegistrosPeriodo("func-3291659", "2026-06-15", "2026-06-15", "0538 - Licença Méd. Dispensada da Perícia"),

    // VIVIAN THAISNANDA BERTOLDO LOPES (3295727)
    ...gerarRegistrosPeriodo("func-3295727", "2026-06-29", "2026-06-29", "0538 - Licença Méd. Dispensada da Perícia"),
    ...gerarRegistrosPeriodo("func-3295727", "2026-06-23", "2026-06-24", "0538 - Licença Méd. Dispensada da Perícia"),

    // TAIS GOMES DE OLIVEIRA FREITAS (3299609)
    ...gerarRegistrosPeriodo("func-3299609", "2026-06-01", "2026-06-02", "0538 - Licença Méd. Dispensada da Perícia"),
  ];

  return registros;
}
