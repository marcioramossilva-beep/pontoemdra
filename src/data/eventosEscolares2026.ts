import { EventoEscolar, Funcionario, ParticipacaoEvento } from "../types";

/**
 * Calendário Oficial de Sábados Letivos e Eventos Escolares da EMDRA - Ano Letivo de 2026
 * Escola Municipal Deputado Renato Azeredo - Venda Nova / BH
 */

export function gerarEventosEscolaresPadrao2026(funcionarios: Funcionario[]): EventoEscolar[] {
  const funcsAtivos = funcionarios.filter((f) => f.ativo);

  // Helper para gerar lista de presença padrão para um evento
  const criarParticipantes = (
    cargaMin: number,
    ausentesJustificadosIds: string[] = [],
    faltasInjustificadasIds: string[] = [],
    dispensadosIds: string[] = []
  ): ParticipacaoEvento[] => {
    return funcsAtivos.map((f) => {
      if (ausentesJustificadosIds.includes(f.id)) {
        return {
          funcionarioId: f.id,
          status: "ausente_justificado",
          minutosComputados: 0,
          observacao: "Atestado médico ou dispensa legal",
        };
      }
      if (faltasInjustificadasIds.includes(f.id)) {
        return {
          funcionarioId: f.id,
          status: "ausente_injustificado",
          minutosComputados: 0,
          observacao: "Ausência não justificada - a repor",
        };
      }
      if (dispensadosIds.includes(f.id)) {
        return {
          funcionarioId: f.id,
          status: "dispensado",
          minutosComputados: 0,
          observacao: "Escala de revezamento ou não convocado",
        };
      }
      return {
        funcionarioId: f.id,
        status: "presente",
        minutosComputados: cargaMin,
        observacao: "Participação integral confirmada",
      };
    });
  };

  // Eventos escolares mantidos a partir de Setembro/2026 (dados anteriores até agosto apagados)
  const eventos: EventoEscolar[] = [
    {
      id: "evento-2026-09-19",
      titulo: "Sábado Letivo - Mostra Cultural e Feira do Conhecimento 2026",
      data: "2026-09-19",
      tipo: "sabado_letivo",
      diaSemanaReferencia: "Sexta-feira",
      cargaHorariaMin: 240,
      horarioInicio: "07:30",
      horarioFim: "11:30",
      publicoAlvo: "Todos os Estudantes, Professores e Familiares",
      local: "Salas de Aula, Pátio e Quadra da EMDRA",
      status: "previsto",
      observacoes:
        "Próximo sábado letivo oficial! Exposição de projetos científicos, robótica, sustentabilidade e apresentações artísticas dos alunos.",
      participantes: criarParticipantes(240),
      criadoEm: "2026-09-01T08:00:00.000Z",
    },
    {
      id: "evento-2026-10-17",
      titulo: "Sábado Letivo - Reposição de Terça-Feira (Semana da Criança e Jogos da Primavera)",
      data: "2026-10-17",
      tipo: "esportivo_comunitario",
      diaSemanaReferencia: "Terça-feira",
      cargaHorariaMin: 240,
      horarioInicio: "07:30",
      horarioFim: "11:30",
      publicoAlvo: "Estudantes dos Anos Iniciais e Finais",
      local: "Complexo Esportivo e Pátio da EMDRA",
      status: "previsto",
      observacoes:
        "Circuito de jogos cooperativos, gincana esportiva, oficinas de recreação e reposição letiva curricular.",
      participantes: criarParticipantes(240),
      criadoEm: "2026-09-01T08:00:00.000Z",
    },
    {
      id: "evento-2026-11-21",
      titulo: "Sábado Letivo - Consciência Negra e Diversidade Cultural",
      data: "2026-11-21",
      tipo: "sabado_letivo",
      diaSemanaReferencia: "Quarta-feira",
      cargaHorariaMin: 240,
      horarioInicio: "07:30",
      horarioFim: "11:30",
      publicoAlvo: "Toda a Comunidade Escolar da EMDRA",
      local: "Auditório e Pátio Central",
      status: "previsto",
      observacoes:
        "Projetos afro-brasileiros e indígenas, rodas de capoeira, poesia, literatura e culinária ancestral.",
      participantes: criarParticipantes(240),
      criadoEm: "2026-09-01T08:00:00.000Z",
    },
    {
      id: "evento-2026-12-12",
      titulo: "Sábado Letivo - Encerramento do Ano Letivo e Conselho de Classe Final",
      data: "2026-12-12",
      tipo: "reuniao_pais_conselho",
      diaSemanaReferencia: "Segunda-feira",
      cargaHorariaMin: 240,
      horarioInicio: "08:00",
      horarioFim: "12:00",
      publicoAlvo: "Professores, Especialistas, Direção e Responsáveis",
      local: "Salas de aula da EMDRA",
      status: "previsto",
      observacoes:
        "Fechamento das médias finais de 2026, consolidação de atas, conselho de classe e formatura das turmas do 9º ano.",
      participantes: criarParticipantes(240),
      criadoEm: "2026-09-01T08:00:00.000Z",
    },
  ];

  return eventos;
}
