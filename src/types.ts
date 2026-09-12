export interface AppMeta {
  jornadaPadraoMin: number; // minutos de jornada diária padrão da escola (ex.: 240 = 4h)
  criadoEm: string; // ISO-8601
  adminEmail?: string; // e-mail oficial do administrador (marcio.ramos.silva@gmail.com)
  masterPasswordHash?: string; // hash SHA-256 da senha master configurada
}

export interface AuthSession {
  autenticado: boolean;
  tipo: "google" | "senha_master";
  email: string;
  nome: string;
  fotoUrl?: string | null;
  autenticadoEm: string; // ISO-8601
}

export type Turno = "Manhã" | "Tarde" | "Noite" | "Integral" | "Extensão";

export interface Funcionario {
  id: string; // string único
  nome: string;
  bm?: string; // Boletim de Matrícula (ex: 074156X)
  cargo?: string; // ex.: 1508 - PM, 1508 - D, 1512 - VD
  turno?: Turno; // turno de trabalho (Manhã, Tarde, Noite, Integral, Extensão)
  lotacao?: string; // ex.: EMDRA, EMPPG
  jornadaMin: number | null; // jornada própria em minutos; null = usa padrão
  ativo: boolean; // false = inativo
  criadoEm: string; // ISO-8601
}

export type TipoRegistro =
  | "atraso"
  | "saida_antecipada"
  | "falta"
  | "negociacao_credito"
  | "negociacao_debito"
  | "ajuste";

export type OrigemRegistro = "manual" | "texto" | "planilha";

export interface Registro {
  id: string; // string único
  funcionarioId: string;
  tipo: TipoRegistro;
  data: string; // AAAA-MM-DD
  minutos: number | null;
  abonada: boolean | null; // só relevante para tipo "falta"
  substituto?: string; // Nome do possível substituto (para faltas/atestados)
  impactoBanco?: boolean | null; // se false, não afeta o saldo (ex: falta assumida com desconto em folha)
  observacao: string;
  origem: OrigemRegistro;
  criadoEm: string; // ISO-8601
  excluidoEm: string | null; // soft-delete: registro nunca é removido de fato, só marcado
}

export interface AppState {
  meta: AppMeta;
  funcionarios: Funcionario[];
  registros: Registro[];
  eventosEscolares?: EventoEscolar[];
}

export type CategoriaEvento =
  | "sabado_letivo"
  | "evento_cultural"
  | "reuniao_pais_conselho"
  | "formacao_pedagogica"
  | "esportivo_comunitario";

export type StatusEvento = "previsto" | "realizado" | "cancelado";

export type StatusParticipacao =
  | "presente"
  | "ausente_justificado"
  | "ausente_injustificado"
  | "dispensado";

export interface ParticipacaoEvento {
  funcionarioId: string;
  status: StatusParticipacao;
  minutosComputados: number; // minutos a computar/creditados
  observacao?: string;
  registroId?: string; // ID do registro vinculado no banco de horas
}

export interface EventoEscolar {
  id: string;
  titulo: string;
  data: string; // AAAA-MM-DD
  tipo: CategoriaEvento;
  diaSemanaReferencia?: string; // ex: "Segunda-feira", "Quarta-feira", etc.
  cargaHorariaMin: number; // ex: 240 (4h)
  horarioInicio: string; // ex: "07:30"
  horarioFim: string; // ex: "11:30"
  publicoAlvo: string; // ex: "Ensino Fundamental I e II"
  local: string; // ex: "Quadra e Pátio da EMDRA"
  status: StatusEvento;
  observacoes: string;
  participantes: ParticipacaoEvento[];
  criadoEm: string; // ISO-8601
}

export interface EventoExtraido {
  tempId: string;
  nomeCitado: string;
  funcionarioId: string | null; // se fez match com um existente
  criarNovoFuncionario: boolean;
  novoNome: string;
  novoCargo: string;
  tipo: TipoRegistro;
  data: string; // AAAA-MM-DD
  minutos: number | null;
  abonada: boolean | null;
  substituto?: string;
  impactoBanco?: boolean | null;
  duracaoDias: number; // quantidade de dias corridos para expandir
  observacao: string;
  avisoMatch?: string;
}

export interface AlertaFuncionario {
  funcionario: Funcionario;
  saldoMinutosMes: number;
  saldoMinutosTotal: number;
  atrasosMes: number;
  faltasNaoAbonadasMes: number;
  motivos: string[];
}
