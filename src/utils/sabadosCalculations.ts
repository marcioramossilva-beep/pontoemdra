import {
  AppState,
  CategoriaEvento,
  EventoEscolar,
  Funcionario,
  ParticipacaoEvento,
  Registro,
  StatusEvento,
  StatusParticipacao,
} from "../types";
import { formatDateBR, getTodayISO } from "./dateUtils";

export interface ServidorResumoSabados {
  funcionario: Funcionario;
  totalPresente: number;
  totalAusenteJustificado: number;
  totalAusenteInjustificado: number;
  totalDispensado: number;
  totalMinutosCumpridos: number;
  percentualPresenca: number;
  temPendencia: boolean;
}

export interface EstatisticasSabadosEventos {
  ano: number;
  totalEventos: number;
  totalSabadosLetivos: number;
  totalEventosCulturais: number;
  totalConselhoReuniao: number;
  totalFormacao: number;
  totalRealizados: number;
  totalPrevistos: number;
  totalCancelados: number;
  cargaHorariaTotalPlanejadaMin: number;
  cargaHorariaCumpridaMin: number;
  taxaPresencaMediaGeral: number;
  proximoEvento: EventoEscolar | null;
  diasAteProximoEvento: number | null;
  totalAusenciasInjustificadasAno: number;
  resumoPorServidor: ServidorResumoSabados[];
}

export function formatCategoriaEvento(tipo: CategoriaEvento): string {
  switch (tipo) {
    case "sabado_letivo":
      return "Sábado Letivo (Reposição)";
    case "evento_cultural":
      return "Evento Comunitário / Cultural";
    case "reuniao_pais_conselho":
      return "Reunião de Pais / Conselho de Classe";
    case "formacao_pedagogica":
      return "Parada Pedagógica / Formação";
    case "esportivo_comunitario":
      return "Jogos / Esporte / Gincana";
    default:
      return "Evento Escolar";
  }
}

export function getBadgeCategoriaEvento(tipo: CategoriaEvento) {
  switch (tipo) {
    case "sabado_letivo":
      return {
        label: "Sábado Letivo",
        bg: "bg-emerald-50 dark:bg-emerald-950/40",
        text: "text-emerald-700 dark:text-emerald-300",
        border: "border-emerald-200 dark:border-emerald-800/60",
      };
    case "evento_cultural":
      return {
        label: "Evento Cultural",
        bg: "bg-purple-50 dark:bg-purple-950/40",
        text: "text-purple-700 dark:text-purple-300",
        border: "border-purple-200 dark:border-purple-800/60",
      };
    case "reuniao_pais_conselho":
      return {
        label: "Conselho / Pais",
        bg: "bg-blue-50 dark:bg-blue-950/40",
        text: "text-blue-700 dark:text-blue-300",
        border: "border-blue-200 dark:border-blue-800/60",
      };
    case "formacao_pedagogica":
      return {
        label: "Formação Docente",
        bg: "bg-amber-50 dark:bg-amber-950/40",
        text: "text-amber-700 dark:text-amber-300",
        border: "border-amber-200 dark:border-amber-800/60",
      };
    case "esportivo_comunitario":
      return {
        label: "Gincana / Esporte",
        bg: "bg-teal-50 dark:bg-teal-950/40",
        text: "text-teal-700 dark:text-teal-300",
        border: "border-teal-200 dark:border-teal-800/60",
      };
    default:
      return {
        label: "Evento",
        bg: "bg-neutral-50 dark:bg-neutral-900",
        text: "text-neutral-700 dark:text-neutral-300",
        border: "border-neutral-200 dark:border-neutral-800",
      };
  }
}

export function getBadgeStatusEvento(status: StatusEvento) {
  switch (status) {
    case "realizado":
      return {
        label: "Realizado",
        bg: "bg-emerald-100 dark:bg-emerald-950/50",
        text: "text-emerald-800 dark:text-emerald-200",
        border: "border-emerald-300 dark:border-emerald-700",
      };
    case "previsto":
      return {
        label: "Previsto / Agendado",
        bg: "bg-amber-100 dark:bg-amber-950/50",
        text: "text-amber-800 dark:text-amber-200",
        border: "border-amber-300 dark:border-amber-700",
      };
    case "cancelado":
      return {
        label: "Cancelado / Transferido",
        bg: "bg-rose-100 dark:bg-rose-950/50",
        text: "text-rose-800 dark:text-rose-200",
        border: "border-rose-300 dark:border-rose-700",
      };
  }
}

export function getBadgeStatusParticipacao(status: StatusParticipacao) {
  switch (status) {
    case "presente":
      return {
        label: "Presente",
        bg: "bg-emerald-50 dark:bg-emerald-950/40",
        text: "text-emerald-700 dark:text-emerald-300",
        border: "border-emerald-200 dark:border-emerald-800",
      };
    case "ausente_justificado":
      return {
        label: "Justificado (Atestado)",
        bg: "bg-sky-50 dark:bg-sky-950/40",
        text: "text-sky-700 dark:text-sky-300",
        border: "border-sky-200 dark:border-sky-800",
      };
    case "ausente_injustificado":
      return {
        label: "Falta (A Repor)",
        bg: "bg-rose-50 dark:bg-rose-950/40",
        text: "text-rose-700 dark:text-rose-300",
        border: "border-rose-200 dark:border-rose-800",
      };
    case "dispensado":
      return {
        label: "Dispensado / Revezamento",
        bg: "bg-neutral-100 dark:bg-neutral-800",
        text: "text-neutral-600 dark:text-neutral-400",
        border: "border-neutral-200 dark:border-neutral-700",
      };
  }
}

/**
 * Consolida estatísticas gerais para o dashboard de Sábados Letivos e Eventos
 */
export function calcularEstatisticasSabadosEventos(
  eventos: EventoEscolar[],
  funcionarios: Funcionario[],
  ano: number = 2026
): EstatisticasSabadosEventos {
  const eventosAno = eventos.filter((e) => e.data.startsWith(`${ano}-`));
  const hoje = getTodayISO();

  const totalEventos = eventosAno.length;
  const totalSabadosLetivos = eventosAno.filter((e) => e.tipo === "sabado_letivo").length;
  const totalEventosCulturais = eventosAno.filter((e) => e.tipo === "evento_cultural").length;
  const totalConselhoReuniao = eventosAno.filter((e) => e.tipo === "reuniao_pais_conselho").length;
  const totalFormacao = eventosAno.filter((e) => e.tipo === "formacao_pedagogica").length;

  const totalRealizados = eventosAno.filter((e) => e.status === "realizado").length;
  const totalPrevistos = eventosAno.filter((e) => e.status === "previsto").length;
  const totalCancelados = eventosAno.filter((e) => e.status === "cancelado").length;

  const cargaHorariaTotalPlanejadaMin = eventosAno.reduce((acc, e) => acc + (e.cargaHorariaMin || 0), 0);
  const cargaHorariaCumpridaMin = eventosAno
    .filter((e) => e.status === "realizado")
    .reduce((acc, e) => acc + (e.cargaHorariaMin || 0), 0);

  // Próximo evento futuro em relação a hoje
  const eventosFuturos = eventosAno
    .filter((e) => e.data >= hoje && e.status !== "cancelado")
    .sort((a, b) => a.data.localeCompare(b.data));

  const proximoEvento = eventosFuturos.length > 0 ? eventosFuturos[0] : null;
  let diasAteProximoEvento: number | null = null;
  if (proximoEvento) {
    const dHoje = new Date(`${hoje}T12:00:00Z`).getTime();
    const dProx = new Date(`${proximoEvento.data}T12:00:00Z`).getTime();
    diasAteProximoEvento = Math.max(0, Math.round((dProx - dHoje) / (1000 * 60 * 60 * 24)));
  }

  // Estatísticas por servidor
  const funcsAtivos = funcionarios.filter((f) => f.ativo);
  const eventosRealizados = eventosAno.filter((e) => e.status === "realizado");

  let somaTaxaPresenca = 0;
  let totalAusenciasInjustificadasAno = 0;

  const resumoPorServidor: ServidorResumoSabados[] = funcsAtivos.map((func) => {
    let totalPresente = 0;
    let totalAusenteJustificado = 0;
    let totalAusenteInjustificado = 0;
    let totalDispensado = 0;
    let totalMinutosCumpridos = 0;

    eventosRealizados.forEach((ev) => {
      const part = ev.participantes?.find((p) => p.funcionarioId === func.id);
      if (!part || part.status === "presente") {
        totalPresente++;
        totalMinutosCumpridos += ev.cargaHorariaMin || 0;
      } else if (part.status === "ausente_justificado") {
        totalAusenteJustificado++;
      } else if (part.status === "ausente_injustificado") {
        totalAusenteInjustificado++;
        totalAusenciasInjustificadasAno++;
      } else if (part.status === "dispensado") {
        totalDispensado++;
      }
    });

    const totalConvocacoes = totalPresente + totalAusenteJustificado + totalAusenteInjustificado;
    const percentualPresenca =
      totalConvocacoes > 0 ? Math.round((totalPresente / totalConvocacoes) * 100) : 100;

    somaTaxaPresenca += percentualPresenca;

    return {
      funcionario: func,
      totalPresente,
      totalAusenteJustificado,
      totalAusenteInjustificado,
      totalDispensado,
      totalMinutosCumpridos,
      percentualPresenca,
      temPendencia: totalAusenteInjustificado > 0,
    };
  });

  // Ordena os servidores: quem tem pendências primeiro, depois por minutos cumpridos desc
  resumoPorServidor.sort((a, b) => {
    if (a.temPendencia && !b.temPendencia) return -1;
    if (!a.temPendencia && b.temPendencia) return 1;
    return b.totalMinutosCumpridos - a.totalMinutosCumpridos;
  });

  const taxaPresencaMediaGeral =
    funcsAtivos.length > 0 ? Math.round(somaTaxaPresenca / funcsAtivos.length) : 100;

  return {
    ano,
    totalEventos,
    totalSabadosLetivos,
    totalEventosCulturais,
    totalConselhoReuniao,
    totalFormacao,
    totalRealizados,
    totalPrevistos,
    totalCancelados,
    cargaHorariaTotalPlanejadaMin,
    cargaHorariaCumpridaMin,
    taxaPresencaMediaGeral,
    proximoEvento,
    diasAteProximoEvento,
    totalAusenciasInjustificadasAno,
    resumoPorServidor,
  };
}

/**
 * Gera os registros de Banco de Horas (negociacao_credito ou falta) para um evento escolar
 */
export function sincronizarEventoComBancoDeHoras(
  evento: EventoEscolar,
  registrosExistentes: Registro[],
  funcionarios: Funcionario[]
): { novosRegistros: Registro[]; alteradosCount: number } {
  const agora = new Date().toISOString();
  const prefixoObs = `[${evento.titulo}]`;
  const novosRegistros: Registro[] = [];

  // Encontra registros já criados para este evento e data para evitar duplicidade
  const jaCriadosParaEvento = new Set(
    registrosExistentes
      .filter((r) => !r.excluidoEm && r.data === evento.data && r.observacao?.includes(prefixoObs))
      .map((r) => `${r.funcionarioId}-${r.tipo}`)
  );

  evento.participantes.forEach((p) => {
    const f = funcionarios.find((func) => func.id === p.funcionarioId);
    if (!f) return;

    if (p.status === "presente" && p.minutosComputados > 0) {
      const chave = `${f.id}-negociacao_credito`;
      if (!jaCriadosParaEvento.has(chave)) {
        novosRegistros.push({
          id: `reg-sabado-${evento.id}-${f.id}-${Date.now().toString(36)}`,
          funcionarioId: f.id,
          tipo: "negociacao_credito",
          data: evento.data,
          minutos: p.minutosComputados,
          abonada: null,
          impactoBanco: true,
          observacao: `${prefixoObs} Atuação em Sábado Letivo / Evento Escolar (${p.minutosComputados / 60}h)`,
          origem: "manual",
          criadoEm: agora,
          excluidoEm: null,
        });
      }
    } else if (p.status === "ausente_injustificado") {
      const chave = `${f.id}-falta`;
      if (!jaCriadosParaEvento.has(chave)) {
        novosRegistros.push({
          id: `reg-sabado-falta-${evento.id}-${f.id}-${Date.now().toString(36)}`,
          funcionarioId: f.id,
          tipo: "falta",
          data: evento.data,
          minutos: evento.cargaHorariaMin,
          abonada: false,
          impactoBanco: true,
          observacao: `${prefixoObs} Falta em Sábado Letivo obrigatório sem justificativa legal - Débito a repor`,
          origem: "manual",
          criadoEm: agora,
          excluidoEm: null,
        });
      }
    }
  });

  return {
    novosRegistros,
    alteradosCount: novosRegistros.length,
  };
}
