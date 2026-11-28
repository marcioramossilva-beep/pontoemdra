import { AppState, Funcionario, Registro, Turno } from "../types";
import { getRegistrosSetembro2026 } from "./lancamentosSetembro2026";

/**
 * Dados oficiais extraídos das planilhas:
 * Sistema Gestão Escolar - Módulo Pessoal - 04/09/2026
 * DIRE VENDA NOVA - Escola Municipal Deputado Renato Azeredo (EMDRA)
 * AMP DE SERVIDORES DO MÊS DE AGOSTO DE 2026
 */

function inferirTurnoInicial(cargo: string): Turno {
  const c = cargo.toLowerCase();
  if (c.includes("1512") || c.includes("tarde") || c.includes("1509")) return "Tarde";
  if (c.includes("noite") || c.includes("eja")) return "Noite";
  if (c.includes("diretor") || c.includes("vice") || c.includes("1508 - d") || c.includes("1512 - vd")) return "Integral";
  if (c.includes("extensão") || c.includes("extensao")) return "Extensão";
  return "Manhã";
}

function makeFunc(
  id: string,
  bm: string,
  nome: string,
  cargo: string,
  lotacao: string = "EMDRA",
  jornadaMin: number | null = null,
  turno?: Turno
): Funcionario {
  return {
    id,
    bm,
    nome,
    cargo,
    turno: turno || inferirTurnoInicial(cargo),
    lotacao,
    jornadaMin,
    ativo: true,
    criadoEm: "2026-08-01T08:00:00.000Z",
  };
}

/**
 * Cria registros diários para períodos de licença ou atestado.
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
      id: `reg-${funcId}-${dataStr}-${i}`,
      funcionarioId: funcId,
      tipo,
      data: dataStr,
      minutos: null,
      abonada,
      observacao: obs,
      origem: "planilha",
      criadoEm: "2026-09-01T12:00:00.000Z",
      excluidoEm: null,
    });
  }

  return regs;
}

export function getPlanilhaAgostoState(): AppState {
  // Lista oficial de servidores de agosto de 2026 da EMDRA
  const funcionarios: Funcionario[] = [
    // Servidores com ocorrências no mês
    makeFunc("func-074156X", "074156X", "Jader Guimarães de Abreu", "1508 - RF", "EMDRA"),
    makeFunc("func-0782673", "0782673", "Liliane Araujo Nicolau Reis", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-078448X", "078448X", "Darc Aparecida de Oliveira Silva", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0795686", "0795686", "Claudia de Moraes Faustino Barros", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-0964585", "0964585", "Liriane de Freitas Eyer", "1508 - RF", "EMDRA"),
    makeFunc("func-0965913", "0965913", "Leandra Vieira", "1508 - RF", "EMDRA"),
    makeFunc("func-0967258", "0967258", "Edneia Angelica Gomes", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0981293", "0981293", "Tatiane Aparecida Nogueira Soares", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1013716", "1013716", "Gliciane Priscila Freitas Mota de Souza", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-106874X", "106874X", "Kelly de Souza Silva", "1508 - RF", "EMDRA"),
    makeFunc("func-1102492", "1102492", "Amarilda Aparecida Gomes Silva", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1107419", "1107419", "Maria Irene do Porto Pinto", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1116205", "1116205", "Erinilton Gomes Soares", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1120326", "1120326", "Giselle Moreira Silva Gomes", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1121047", "1121047", "Amanda Camila Soares", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1155197", "1155197", "Claudia Barbara Marques Bello Jose", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1158447", "1158447", "Maria Rita Teixeira", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1163610", "1163610", "Wania de Medeiros Fioreze Araujo", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1175112", "1175112", "Morgana Dornelas Vieira Andrade Rocha", "1508 - PM (Extensão/Lotação)", "EMDRA"),
    makeFunc("func-1175155", "1175155", "Monica Aparecida Alves", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1176704", "1176704", "Ednalva Amelia de Jesus", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3124779", "3124779", "Daniela Vieira Paes", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-3131155", "3131155", "Marcia Aparecida Silva", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3131171", "3131171", "Jardel Pereira Fernandes", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-3148082", "3148082", "Glauciene Gonçalves Ferreira", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3255563", "3255563", "Franciele Barbosa dos Santos", "1515", "EMDRA"),
    makeFunc("func-3258163", "3258163", "Cleiton da Silva Ramos", "1515", "EMDRA"),
    makeFunc("func-328945X", "328945X", "Jaqueline Felisberto Araujo", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3291659", "3291659", "Helenice de Lima Amorim Reis", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3295727", "3295727", "Vivian Thaisnanda Bertoldo Lopes", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3299846", "3299846", "Sandra Fernandes Alvarenga", "1508 - PM (Lotação/Extensão)", "EMDRA"),

    // Servidores vinculados/extensão externa com ocorrências (Planilha 1)
    makeFunc("func-0965018", "0965018", "Alessandra Cristina Bernardino Assunção", "1508 - PM (Extensão)", "EMPPG"),
    makeFunc("func-1003257", "1003257", "Katia Regina Gomes dos Santos", "1512 - PM (Extensão)", "EMEIMQ"),
    makeFunc("func-1120180", "1120180", "Alessandra Ferreira da Cruz", "1512 - PM (Extensão)", "EMMK"),

    // Demais Servidores da EMDRA (Frequência integral no mês)
    makeFunc("func-0325426", "0325426", "Dalmo de Freitas Ribeiro", "1506 - AUE", "EMDRA"),
    makeFunc("func-0427709", "0427709", "Fatima Maria dos Santos Ribeiro", "1508 - STF", "EMDRA"),
    makeFunc("func-0459074", "0459074", "Agda Elisa Nunes Costa", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-0499092", "0499092", "Angela Pinto dos Santos", "1508 - STF", "EMDRA"),
    makeFunc("func-0700642", "0700642", "Claudio Rodrigues Lima", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0741837", "0741837", "Marcio Ramos da Silva", "1508 - D (Diretor)", "EMDRA"),
    makeFunc("func-0788418", "0788418", "Kelly de Souza Silva (Professora)", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0795368", "0795368", "Sirlei de Souza Franca", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-079745X", "079745X", "Liliana Pinto dos Santos", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0811347", "0811347", "Michelle Gonçalves de Melo", "1931", "EMDRA"),
    makeFunc("func-081754X", "081754X", "Nadia Martins Heilbuth", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0839233", "0839233", "Delza dos Santos Gonçalves", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0866680", "0866680", "Marinalva Ferreira Santos", "1508 - PM", "EMDRA"),
    makeFunc("func-0929291", "0929291", "Ana Paula Soares da Silva Gomes", "1515", "EMDRA"),
    makeFunc("func-0942654", "0942654", "Patricia Lopes da Silva de Almeida", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0953567", "0953567", "Gislane Mendes Pinto", "1512 - PM", "EMDRA"),
    makeFunc("func-0963643", "0963643", "Vanessa Aparecida dos Santos Lemos", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-0996231", "0996231", "Mariana de Morais Lopes", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-101173X", "101173X", "Silvania Felix", "1515", "EMDRA"),
    makeFunc("func-1016944", "1016944", "Talita Moura Rabelo de Almeida", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-1028748", "1028748", "Simone Cristina da Costa Vallory", "1515", "EMDRA"),
    makeFunc("func-1034594", "1034594", "Suzete Dutra de Souza", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1046703", "1046703", "Patricia de Oliveira Alves", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1060153", "1060153", "Sonia Patricia Teixeira dos Santos Moreira", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1069096", "1069096", "Cleber Santos Gonzaga", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1077145", "1077145", "Rita de Cássia Fernandes Nepomuceno", "1515", "EMDRA"),
    makeFunc("func-1078486", "1078486", "Deise Nogueira Sousa", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1096220", "1096220", "Elisa Augusto Barbosa Ribeiro", "1512 - VD (Vice-Diretora)", "EMDRA"),
    makeFunc("func-1096492", "1096492", "Ianna Oliveira Pereira Ardisson", "1508 - STF", "EMDRA"),
    makeFunc("func-1109977", "1109977", "Carolina Vilas Boas", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1111459", "1111459", "Debora Alves Santos Ferreira Ribeiro", "1512 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1112994", "1112994", "Wanderson Douglas de Almeida Dias", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-111699X", "111699X", "Alexander Diego da Silva", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1118356", "1118356", "Eliane Nascimento Ferreira", "1508 - PM", "EMDRA"),
    makeFunc("func-1131700", "1131700", "Tiago Jose Gomes", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-1141293", "1141293", "Fabiola Cristina Santos Costa", "1508244", "EMDRA"),
    makeFunc("func-1186238", "1186238", "Guilherme Emanuel Silva e Cota", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-1186289", "1186289", "Dalila Jane da Silva Santos", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-312535X", "312535X", "Ronaldo Soares Mendes Junior", "1508 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-3152101", "3152101", "Elias Moises Ferreira Rocha", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3157731", "3157731", "Eutalio Barcelos Camargo Junior", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3184534", "3184534", "Henrique Moreira Pinto", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3215839", "3215839", "Margareth Martins de Souza Silva", "2052", "EMDRA"),
    makeFunc("func-3230218", "3230218", "Alessandro Hipolito da Silva", "3482", "EMDRA"),
    makeFunc("func-3230935", "3230935", "Maria Aparecida Alves", "3481", "EMDRA"),
    makeFunc("func-3232857", "3232857", "Fernando Junio Gonçalves da Costa", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3249512", "3249512", "Samara Oliveira Honorio", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3272352", "3272352", "Janaina Rocha Chaves", "2057", "EMDRA"),
    makeFunc("func-3273308", "3273308", "Daniela de Andrade Assis", "2057", "EMDRA"),
    makeFunc("func-3278245", "3278245", "Luana Conceição Dias da Silva", "2057", "EMDRA"),
    makeFunc("func-328850X", "328850X", "Luis Henrique de Souza Braz", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3299609", "3299609", "Tais Gomes de Oliveira Freitas", "1508 - PM (Lotação)", "EMDRA"),
    makeFunc("func-3317070", "3317070", "Maria Jose Lara", "1512 - PM (Lotação/Extensão)", "EMDRA"),
    makeFunc("func-3318069", "3318069", "Joao Victor da Fonseca Oliveira", "1508 - PM", "EMDRA"),

    // Servidores em extensão externa (Planilha 1)
    makeFunc("func-038581X", "038581X", "Sonia Aparecida de Souza", "1508 - PM (Extensão)", "EMPPG"),
    makeFunc("func-0505181", "0505181", "Maria Helena Mansur da Rocha", "1508 - PM (Extensão)", "EMPMA"),
    makeFunc("func-070110X", "070110X", "Joaquim Jairo de Souza", "1508 - PM (Extensão)", "EMMK"),
    makeFunc("func-082001X", "082001X", "Edina Rodrigues de Oliveira", "1512 - PM", "EMEIJG"),
    makeFunc("func-0919148", "0919148", "Sayonara Ferreira Guimarães", "1512 - PM", "EMEISV"),
    makeFunc("func-0927159", "0927159", "Renata Pereira Rocha", "1508 - PM", "EMPMMC"),
    makeFunc("func-1136184", "1136184", "Michele Freitas de Oliveira", "1508 - PM", "EMPPG"),
    makeFunc("func-1298796", "1298796", "Carla Juliana Rocha Gripp", "1508 - PM", "EMCC"),
    makeFunc("func-3149062", "3149062", "Cristina Aparecida Evangelista", "1508 - PM (Extensão)", "EMMK"),
    makeFunc("func-3150230", "3150230", "Sergio Reis da Silva", "1508 - PM", "EMAP"),
    makeFunc("func-3229732", "3229732", "Wendel Rogerio da Cunha Costa", "1508 - PM (Extensão)", "EMAZ"),
    makeFunc("func-3309655", "3309655", "Elenice Fernandes da Rocha", "1512 - PM (Extensão)", "EMEIPL"),
  ];

  // Registros de ocorrências: dados até o mês de agosto de 2026 foram apagados
  // Mantidos exclusivamente os lançamentos oficiais a partir de Setembro/2026
  const registros: Registro[] = [
    // Lançamentos Oficiais de Setembro/2026 (35 ativos e 1 excluído em 09/09)
    ...getRegistrosSetembro2026(),
  ];

  return {
    meta: {
      jornadaPadraoMin: 240, // 4 horas
      criadoEm: "2026-09-01T08:00:00.000Z",
    },
    funcionarios,
    registros,
  };
}
