import { Registro } from "../types";

/**
 * Lançamentos Oficiais de Setembro/2026 no Banco de Horas EMDRA
 * Total de 35 registros ativos e 1 registro excluído pela direção em 09/09/2026.
 */
export function getRegistrosSetembro2026(): Registro[] {
  const registros: Registro[] = [
    // 01/09 - Maria Rita (Falta, Abonada: Sim, Obs: Atestado)
    {
      id: "reg-set26-mariarita-01",
      funcionarioId: "func-1158447", // Maria Rita Teixeira
      data: "2026-09-01",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado",
      origem: "planilha",
      criadoEm: "2026-09-01T08:00:00.000Z",
      excluidoEm: null,
    },

    // 01 a 04/09 - Vânia (Falta, 4 registros, Abonada: Sim, Obs: Atestado de 4 dias)
    {
      id: "reg-set26-vania-01",
      funcionarioId: "func-1163610", // Wania de Medeiros Fioreze Araujo
      data: "2026-09-01",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado de 4 dias (dia 1 de 4)",
      origem: "planilha",
      criadoEm: "2026-09-01T08:00:00.000Z",
      excluidoEm: null,
    },
    {
      id: "reg-set26-vania-02",
      funcionarioId: "func-1163610",
      data: "2026-09-02",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado de 4 dias (dia 2 de 4)",
      origem: "planilha",
      criadoEm: "2026-09-01T08:00:00.000Z",
      excluidoEm: null,
    },
    {
      id: "reg-set26-vania-03",
      funcionarioId: "func-1163610",
      data: "2026-09-03",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado de 4 dias (dia 3 de 4)",
      origem: "planilha",
      criadoEm: "2026-09-01T08:00:00.000Z",
      excluidoEm: null,
    },
    {
      id: "reg-set26-vania-04",
      funcionarioId: "func-1163610",
      data: "2026-09-04",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado de 4 dias (dia 4 de 4)",
      origem: "planilha",
      criadoEm: "2026-09-01T08:00:00.000Z",
      excluidoEm: null,
    },

    // 02/09 - Wanderson (Falta, Abonada: Sim, Obs: Faltou dia 02/09)
    {
      id: "reg-set26-wanderson-02",
      funcionarioId: "func-1112994", // Wanderson Douglas de Almeida Dias
      data: "2026-09-02",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Faltou dia 02/09",
      origem: "planilha",
      criadoEm: "2026-09-02T08:00:00.000Z",
      excluidoEm: null,
    },

    // 02/09 - Glauciene (Falta, Abonada: Sim, Obs: Atestado)
    {
      id: "reg-set26-glauciene-02",
      funcionarioId: "func-3148082", // Glauciene Gonçalves Ferreira
      data: "2026-09-02",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado",
      origem: "planilha",
      criadoEm: "2026-09-02T08:00:00.000Z",
      excluidoEm: null,
    },

    // 03/09 - Sirlei (Falta, Abonada: Sim, Obs: Atestado)
    {
      id: "reg-set26-sirlei-03",
      funcionarioId: "func-0795368", // Sirlei de Souza Franca
      data: "2026-09-03",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado",
      origem: "planilha",
      criadoEm: "2026-09-03T08:00:00.000Z",
      excluidoEm: null,
    },

    // 04/09 - Vivian (Falta, Abonada: Sim, Obs: Atestado)
    {
      id: "reg-set26-vivian-04",
      funcionarioId: "func-3295727", // Vivian Thaisnanda Bertoldo Lopes
      data: "2026-09-04",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado",
      origem: "planilha",
      criadoEm: "2026-09-04T08:00:00.000Z",
      excluidoEm: null,
    },

    // 04/09 - Jardel (Falta, Abonada: Sim, Obs: Atestado)
    {
      id: "reg-set26-jardel-04",
      funcionarioId: "func-3131171", // Jardel Pereira Fernandes
      data: "2026-09-04",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado",
      origem: "planilha",
      criadoEm: "2026-09-04T08:00:00.000Z",
      excluidoEm: null,
    },

    // 04/09 - Maria Helena (Falta, Abonada: NÃO - Gera débito de 1 jornada e alerta!)
    {
      id: "reg-set26-mariahelena-04",
      funcionarioId: "func-0505181", // Maria Helena Mansur da Rocha
      data: "2026-09-04",
      tipo: "falta",
      abonada: false, // Não abonada: desconta jornada de 240 min
      minutos: null,
      observacao: "Faltou na sexta-feira, vai repor",
      origem: "planilha",
      criadoEm: "2026-09-04T08:00:00.000Z",
      excluidoEm: null,
    },

    // 08/09 - Kelly Manhã (Atraso de 2h = 120 min)
    {
      id: "reg-set26-kelly-atraso-08",
      funcionarioId: "func-106874X", // Kelly de Souza Silva (1508 - RF Manhã)
      data: "2026-09-08",
      tipo: "atraso",
      abonada: null,
      minutos: 120, // 2 horas
      observacao: "Atrasou 2 horas",
      origem: "planilha",
      criadoEm: "2026-09-08T08:00:00.000Z",
      excluidoEm: null,
    },

    // 08/09 - Diego (Falta, Abonada: Sim, Obs: TRE)
    {
      id: "reg-set26-diego-08",
      funcionarioId: "func-111699X", // Alexander Diego da Silva
      data: "2026-09-08",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "TRE",
      origem: "planilha",
      criadoEm: "2026-09-08T08:00:00.000Z",
      excluidoEm: null,
    },

    // 08/09 - Márcia Ciências (Falta, Abonada: Sim, Obs: Atestado médico)
    {
      id: "reg-set26-marcia-08",
      funcionarioId: "func-3131155", // Marcia Aparecida Silva
      data: "2026-09-08",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Atestado médico",
      origem: "planilha",
      criadoEm: "2026-09-08T08:00:00.000Z",
      excluidoEm: null,
    },

    // 08–26/09 (em andamento até 28/09) - Vanessa (19 registros lançados até hoje, de 20 previstos)
    // Vanessa Aparecida dos Santos Lemos (func-0963643) - Atestado de 20 dias
    ...Array.from({ length: 19 }).map((_, idx) => {
      const diaNum = 8 + idx; // De 08 a 26 de setembro
      const diaStr = String(diaNum).padStart(2, "0");
      const diaAtestado = idx + 1;
      return {
        id: `reg-set26-vanessa-${diaStr}`,
        funcionarioId: "func-0963643",
        data: `2026-09-${diaStr}`,
        tipo: "falta" as const,
        abonada: true,
        minutos: null,
        observacao: `Atestado de 20 dias (dia ${diaAtestado} de 20)`,
        origem: "planilha" as const,
        criadoEm: "2026-09-08T08:00:00.000Z",
        excluidoEm: null,
      };
    }),

    // 1 registro excluído em 09/09 pela direção (conforme histórico do usuário)
    {
      id: "reg-set26-excluido-0909",
      funcionarioId: "func-0963643", // Vanessa
      data: "2026-09-09",
      tipo: "falta",
      abonada: true,
      minutos: null,
      observacao: "Lançamento duplicado cancelado pela direção",
      origem: "manual",
      criadoEm: "2026-09-09T08:10:00.000Z",
      excluidoEm: "2026-09-09T08:35:00.000Z", // Excluído em 09/09
    },
  ];

  return registros;
}
