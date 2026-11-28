import { Funcionario, Turno, AppState } from "../types";
import { calcularSaldoFuncionario } from "./calculations";
import { calcularAusentesDoDia } from "./ausenciasDoDiaCalculations";
import { getTodayISO } from "./dateUtils";

export interface InfoTurno {
  id: Turno;
  nome: string;
  horarioPrevisto: string;
  descricao: string;
  tagCor: {
    bg: string;
    text: string;
    border: string;
    darkBg: string;
    darkText: string;
    badgeBg: string;
    badgeText: string;
  };
}

export const LISTA_TURNOS: InfoTurno[] = [
  {
    id: "Manhã",
    nome: "Turno da Manhã",
    horarioPrevisto: "07:00 às 11:15",
    descricao: "1º Turno Escolar Matutino (Professores e Apoio)",
    tagCor: {
      bg: "bg-orange-50",
      text: "text-orange-900",
      border: "border-orange-200",
      darkBg: "dark:bg-orange-950/30",
      darkText: "dark:text-orange-200",
      badgeBg: "bg-orange-100 dark:bg-orange-900/60",
      badgeText: "text-orange-800 dark:text-orange-300",
    },
  },
  {
    id: "Tarde",
    nome: "Turno da Tarde",
    horarioPrevisto: "13:00 às 17:15",
    descricao: "2º Turno Escolar Vespertino (Professores e Apoio)",
    tagCor: {
      bg: "bg-blue-50",
      text: "text-blue-900",
      border: "border-blue-200",
      darkBg: "dark:bg-blue-950/30",
      darkText: "dark:text-blue-200",
      badgeBg: "bg-blue-100 dark:bg-blue-900/60",
      badgeText: "text-blue-800 dark:text-blue-300",
    },
  },
  {
    id: "Integral",
    nome: "Turno Integral / Gestão",
    horarioPrevisto: "07:00 às 17:00",
    descricao: "Direção Escolar, Coordenação e Dedicação Plena",
    tagCor: {
      bg: "bg-emerald-50",
      text: "text-emerald-900",
      border: "border-emerald-200",
      darkBg: "dark:bg-emerald-950/30",
      darkText: "dark:text-emerald-200",
      badgeBg: "bg-emerald-100 dark:bg-emerald-900/60",
      badgeText: "text-emerald-800 dark:text-emerald-300",
    },
  },
  {
    id: "Extensão",
    nome: "Extensão de Jornada",
    horarioPrevisto: "Conforme Convocação",
    descricao: "Complementação de Horas / Dobra Pedagógica",
    tagCor: {
      bg: "bg-purple-50",
      text: "text-purple-900",
      border: "border-purple-200",
      darkBg: "dark:bg-purple-950/30",
      darkText: "dark:text-purple-200",
      badgeBg: "bg-purple-100 dark:bg-purple-900/60",
      badgeText: "text-purple-800 dark:text-purple-300",
    },
  },
  {
    id: "Noite",
    nome: "Turno da Noite",
    horarioPrevisto: "18:30 às 22:00",
    descricao: "3º Turno Noturno / EJA (Educação de Jovens e Adultos)",
    tagCor: {
      bg: "bg-indigo-50",
      text: "text-indigo-900",
      border: "border-indigo-200",
      darkBg: "dark:bg-indigo-950/30",
      darkText: "dark:text-indigo-200",
      badgeBg: "bg-indigo-100 dark:bg-indigo-900/60",
      badgeText: "text-indigo-800 dark:text-indigo-300",
    },
  },
];

/**
 * Identifica com precisão o turno de um servidor.
 * Prioriza o campo explícito f.turno e faz fallback inteligente pelo cargo.
 */
export function resolverTurnoFuncionario(f: Funcionario): Turno {
  if (f.turno && ["Manhã", "Tarde", "Noite", "Integral", "Extensão"].includes(f.turno)) {
    return f.turno;
  }

  if (!f.cargo) return "Manhã";
  const c = f.cargo.toLowerCase();

  if (
    c.includes("diretor") ||
    c.includes("vice") ||
    c.includes("1508 - d") ||
    c.includes("1512 - vd") ||
    c.includes("integral")
  ) {
    return "Integral";
  }

  if (c.includes("extensão") || c.includes("extensao")) {
    return "Extensão";
  }

  if (c.includes("1512") || c.includes("tarde") || c.includes("1509") || c.includes("vespertino")) {
    return "Tarde";
  }

  if (c.includes("noite") || c.includes("eja") || c.includes("noturno")) {
    return "Noite";
  }

  // Padrão geral da escola para 1508 e apoio
  return "Manhã";
}

export interface ServidorNoTurno {
  funcionario: Funcionario;
  turnoEfetivo: Turno;
  saldoMinutos: number;
  jornadaDiariaMin: number;
  statusHoje: {
    ausente: boolean;
    motivo?: string;
    tipo?: string;
  };
}

export interface GrupoTurnoDetalhado {
  info: InfoTurno;
  servidores: ServidorNoTurno[];
  totalAtivos: number;
  totalInativos: number;
  ausentesHoje: number;
  saldoGeralMinutos: number;
}

/**
 * Agrupa os servidores do sistema por turno de trabalho com enriquecimento de dados:
 * saldos de banco de horas, jornada diária e status de presença hoje.
 */
export function agruparPorTurno(
  state: AppState,
  filtroBusca: string = "",
  apenasAtivos: boolean = true
): Record<Turno, GrupoTurnoDetalhado> {
  const hojeISO = getTodayISO();
  const ausentesHoje = calcularAusentesDoDia(state, hojeISO);
  const mapaAusentes = new Map<string, { motivo: string; tipo: string }>();

  ausentesHoje.professoresAusentes.forEach((p) => {
    mapaAusentes.set(p.funcionario.id, {
      motivo: p.motivo || p.tipoDescricao,
      tipo: p.tipoAusencia,
    });
  });

  // Base do acumulador
  const resultado: Record<Turno, GrupoTurnoDetalhado> = {
    Manhã: {
      info: LISTA_TURNOS[0],
      servidores: [],
      totalAtivos: 0,
      totalInativos: 0,
      ausentesHoje: 0,
      saldoGeralMinutos: 0,
    },
    Tarde: {
      info: LISTA_TURNOS[1],
      servidores: [],
      totalAtivos: 0,
      totalInativos: 0,
      ausentesHoje: 0,
      saldoGeralMinutos: 0,
    },
    Integral: {
      info: LISTA_TURNOS[2],
      servidores: [],
      totalAtivos: 0,
      totalInativos: 0,
      ausentesHoje: 0,
      saldoGeralMinutos: 0,
    },
    Extensão: {
      info: LISTA_TURNOS[3],
      servidores: [],
      totalAtivos: 0,
      totalInativos: 0,
      ausentesHoje: 0,
      saldoGeralMinutos: 0,
    },
    Noite: {
      info: LISTA_TURNOS[4],
      servidores: [],
      totalAtivos: 0,
      totalInativos: 0,
      ausentesHoje: 0,
      saldoGeralMinutos: 0,
    },
  };

  const termoLimpo = filtroBusca.trim().toLowerCase();

  state.funcionarios.forEach((f) => {
    if (apenasAtivos && !f.ativo) {
      return;
    }

    if (termoLimpo) {
      const matchNome = f.nome.toLowerCase().includes(termoLimpo);
      const matchBM = f.bm ? f.bm.toLowerCase().includes(termoLimpo) : false;
      const matchCargo = f.cargo ? f.cargo.toLowerCase().includes(termoLimpo) : false;
      const matchLotacao = f.lotacao ? f.lotacao.toLowerCase().includes(termoLimpo) : false;
      if (!matchNome && !matchBM && !matchCargo && !matchLotacao) {
        return;
      }
    }

    const turnoEfetivo = resolverTurnoFuncionario(f);
    const saldo = calcularSaldoFuncionario(f.id, state);
    const infoAusencia = mapaAusentes.get(f.id);

    const jornadaDiaria =
      f.jornadaMin && f.jornadaMin > 0 ? f.jornadaMin : state.meta?.jornadaPadraoMin || 240;

    const item: ServidorNoTurno = {
      funcionario: f,
      turnoEfetivo,
      saldoMinutos: saldo,
      jornadaDiariaMin: jornadaDiaria,
      statusHoje: {
        ausente: !!infoAusencia,
        motivo: infoAusencia?.motivo,
        tipo: infoAusencia?.tipo,
      },
    };

    const grupo = resultado[turnoEfetivo];
    if (grupo) {
      grupo.servidores.push(item);
      if (f.ativo) {
        grupo.totalAtivos++;
        grupo.saldoGeralMinutos += saldo;
        if (item.statusHoje.ausente) {
          grupo.ausentesHoje++;
        }
      } else {
        grupo.totalInativos++;
      }
    }
  });

  // Ordena os servidores de cada turno em ordem alfabética
  Object.values(resultado).forEach((grupo) => {
    grupo.servidores.sort((a, b) => a.funcionario.nome.localeCompare(b.funcionario.nome));
  });

  return resultado;
}
