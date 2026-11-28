import { AppState, Funcionario, Registro, Turno } from "../types";
import { addDaysUTC, formatDateBR, formatDateExtenso, getTodayISO } from "./dateUtils";
import { agruparEmBlocosAfastamento, extrairCodigoGeser } from "./periciaCalculations";

export type TipoAusenciaClassificada =
  | "atestado_medico"
  | "licenca_geser"
  | "falta_injustificada"
  | "falta_assumida"
  | "folga_eleitoral"
  | "licenca_legal"
  | "outra";

export interface ProfessorAusenteDia {
  funcionario: Funcionario;
  tipoAusencia: TipoAusenciaClassificada;
  tipoDescricao: string;
  motivo: string;
  abonada: boolean;
  impactoBanco: boolean;
  minutosDebito: number;
  origemRegistro: string;
  registroId: string;
  turno: Turno | "Geral";
  diasAfastamentoInfo?: string;
  dataRetornoPrevista?: string | null;
  substituto?: string;
  requerSubstituicao: boolean;
}

export interface ProfessorAtrasadoDia {
  funcionario: Funcionario;
  minutosAtraso: number;
  motivo: string;
  registroId: string;
  turno: Turno | "Geral";
}

export interface ResumoAusenciasDia {
  dataISO: string;
  dataExtenso: string;
  ehHoje: boolean;
  totalAusentes: number;
  totalAtestados: number;
  totalFaltasDebito: number;
  totalOutras: number;
  totalAtrasos: number;
  professoresAusentes: ProfessorAusenteDia[];
  professoresAtrasados: ProfessorAtrasadoDia[];
  porTurno: {
    manha: number;
    tarde: number;
    noite: number;
    extensao: number;
    integral: number;
    geral: number;
  };
}

/**
 * Detecta o turno de trabalho com base no cadastro do servidor ou inferência pelo cargo
 */
export function detectarTurnoServidor(f: Funcionario): Turno | "Geral" {
  // 1. Se houver turno explícito no cadastro, usa ele
  if (f.turno) return f.turno;

  // 2. Fallback: Tenta inferir pelo cargo (legado ou se não preenchido)
  if (!f.cargo) return "Geral";
  const c = f.cargo.toLowerCase();
  if (c.includes("manhã") || c.includes("manha") || c.includes("1508")) return "Manhã";
  if (c.includes("tarde") || c.includes("1509")) return "Tarde";
  if (c.includes("noite")) return "Noite";
  if (c.includes("extensão") || c.includes("extensao") || c.includes("1512")) return "Extensão";
  if (c.includes("integral") || c.includes("diretor") || c.includes("vice")) return "Integral";
  
  return "Geral";
}

/**
 * Classifica o tipo e descrição amigável da ausência
 */
function classificarAusencia(reg: Registro): {
  tipo: TipoAusenciaClassificada;
  descricao: string;
  impactoBanco: boolean;
} {
  const obs = (reg.observacao || "").toLowerCase();

  // Licença GESER ou perícia
  if (obs.includes("0516") || obs.includes("geser") || obs.includes("perícia") || obs.includes("pericia")) {
    return {
      tipo: "licenca_geser",
      descricao: "Licença Médica GESER (Abonada)",
      impactoBanco: false,
    };
  }

  // Folga Eleitoral / TRE - Ausência Justificada
  if (
    obs.includes("tre") ||
    obs.includes("eleitoral") ||
    obs.includes("0520") ||
    obs.includes("eleicao") ||
    obs.includes("eleição") ||
    obs.includes("mesario") ||
    obs.includes("mesário") ||
    obs.includes("justiça eleitoral") ||
    obs.includes("justica eleitoral")
  ) {
    return {
      tipo: "folga_eleitoral",
      descricao: "TRE - Ausência Justificada (Folga Eleitoral)",
      impactoBanco: false,
    };
  }

  // Licença Legal / Casamento / Luto
  if (obs.includes("luto") || obs.includes("casamento") || obs.includes("gala")) {
    return {
      tipo: "licenca_legal",
      descricao: "Licença Legal Estatutária (Abonada)",
      impactoBanco: false,
    };
  }

  // Falta com atestado abonada
  if (reg.abonada === true || obs.includes("atestado") || obs.includes("médic") || obs.includes("medic")) {
    return {
      tipo: "atestado_medico",
      descricao: "Atestado Médico (Abonada)",
      impactoBanco: false,
    };
  }

  // Falta assumida (sem impacto banco, desconto em folha)
  if (reg.impactoBanco === false) {
    return {
      tipo: "falta_assumida",
      descricao: "Falta Assumida (Desconto em Folha)",
      impactoBanco: false,
    };
  }

  // Falta injustificada não abonada
  return {
    tipo: "falta_injustificada",
    descricao: "Falta Não Abonada (Débito no Banco)",
    impactoBanco: true,
  };
}

/**
 * Calcula a relação e quantidade exata de professores ausentes para uma data específica
 * (por padrão, o dia atual de hoje)
 */
export function calcularAusentesDoDia(state: AppState, dataAlvo?: string): ResumoAusenciasDia {
  const dataISO = dataAlvo || getTodayISO();
  const hojeISO = getTodayISO();
  const ehHoje = dataISO === hojeISO;
  const dataExtenso = formatDateExtenso(dataISO);

  const jornadaPadraoMin = state.meta.jornadaPadraoMin || 240;
  const funcionariosMap = new Map<string, Funcionario>(
    state.funcionarios.map((f) => [f.id, f])
  );

  const registrosDoDia = state.registros.filter(
    (r) => !r.excluidoEm && r.data === dataISO
  );

  const professoresAusentes: ProfessorAusenteDia[] = [];
  const professoresAtrasados: ProfessorAtrasadoDia[] = [];
  const idsJaProcessados = new Set<string>();

  // 1. Processa registros diretos na data alvo
  for (const reg of registrosDoDia) {
    const func = funcionariosMap.get(reg.funcionarioId);
    if (!func || !func.ativo) continue;

    if (reg.tipo === "falta") {
      const classif = classificarAusencia(reg);
      const turno = detectarTurnoServidor(func);
      const jornadaMin = func.jornadaMin || jornadaPadraoMin;

      // Obtém blocos de atestados caso seja parte de licença contínua
      const registrosFunc = state.registros.filter(
        (r) => r.funcionarioId === func.id && !r.excluidoEm
      );
      const blocos = agruparEmBlocosAfastamento(registrosFunc, dataISO);
      const blocoAtual = blocos.find(
        (b) => b.dataInicio <= dataISO && dataISO <= b.dataFim
      );

      let diasAfastamentoInfo: string | undefined;
      let dataRetornoPrevista: string | null = null;

      if (blocoAtual) {
        dataRetornoPrevista = formatDateBR(blocoAtual.dataRetornoPrevista);
        if (blocoAtual.diasCorridos > 1) {
          diasAfastamentoInfo = `${blocoAtual.diasCorridos} dias (${formatDateBR(blocoAtual.dataInicio)} a ${formatDateBR(blocoAtual.dataFim)})`;
        }
      }

      professoresAusentes.push({
        funcionario: func,
        tipoAusencia: classif.tipo,
        tipoDescricao: classif.descricao,
        motivo: reg.observacao || "Ausência registrada no sistema",
        abonada: reg.abonada === true || classif.tipo === "folga_eleitoral",
        impactoBanco: classif.impactoBanco,
        minutosDebito: classif.impactoBanco ? jornadaMin : 0,
        origemRegistro: reg.origem,
        registroId: reg.id,
        turno,
        diasAfastamentoInfo,
        dataRetornoPrevista,
        substituto: reg.substituto,
        requerSubstituicao: true, // Professores ausentes demandam cobertura pedagógica
      });

      idsJaProcessados.add(func.id);
    } else if (reg.tipo === "atraso" || reg.tipo === "saida_antecipada") {
      const turno = detectarTurnoServidor(func);
      professoresAtrasados.push({
        funcionario: func,
        minutosAtraso: reg.minutos || 0,
        motivo: reg.observacao || (reg.tipo === "atraso" ? "Atraso na entrada" : "Saída antecipada"),
        registroId: reg.id,
        turno,
      });
    }
  }

  // 2. Checagem complementar: servidores em blocos de licença/afastamento em curso na data alvo
  // (caso não haja registro diário explícito lançado para este dia específico)
  for (const func of state.funcionarios) {
    if (!func.ativo || idsJaProcessados.has(func.id)) continue;

    const registrosFunc = state.registros.filter(
      (r) => r.funcionarioId === func.id && !r.excluidoEm
    );
    const blocos = agruparEmBlocosAfastamento(registrosFunc, dataISO);
    const blocoEmCurso = blocos.find(
      (b) => b.dataInicio <= dataISO && dataISO <= b.dataFim
    );

    if (blocoEmCurso) {
      const turno = detectarTurnoServidor(func);
      professoresAusentes.push({
        funcionario: func,
        tipoAusencia: blocoEmCurso.codigoGeser === "0516" ? "licenca_geser" : "atestado_medico",
        tipoDescricao: blocoEmCurso.tipoDescricao,
        motivo: blocoEmCurso.observacao || "Atestado médico em andamento",
        abonada: true,
        impactoBanco: false,
        minutosDebito: 0,
        origemRegistro: "afastamento_continuo",
        registroId: blocoEmCurso.id,
        turno,
        diasAfastamentoInfo: `${blocoEmCurso.diasCorridos} dias (${formatDateBR(blocoEmCurso.dataInicio)} a ${formatDateBR(blocoEmCurso.dataFim)})`,
        dataRetornoPrevista: formatDateBR(blocoEmCurso.dataRetornoPrevista),
        substituto: blocoEmCurso.substituto,
        requerSubstituicao: true,
      });
      idsJaProcessados.add(func.id);
    }
  }

  // Ordena alfabeticamente por nome do professor/servidor
  professoresAusentes.sort((a, b) =>
    a.funcionario.nome.localeCompare(b.funcionario.nome, "pt-BR")
  );

  professoresAtrasados.sort((a, b) =>
    a.funcionario.nome.localeCompare(b.funcionario.nome, "pt-BR")
  );

  // Totais e métricas
  const totalAusentes = professoresAusentes.length;
  const totalAtestados = professoresAusentes.filter(
    (p) => p.tipoAusencia === "atestado_medico" || p.tipoAusencia === "licenca_geser"
  ).length;
  const totalFaltasDebito = professoresAusentes.filter(
    (p) => p.tipoAusencia === "falta_injustificada"
  ).length;
  const totalOutras = totalAusentes - totalAtestados - totalFaltasDebito;

  const porTurno = {
    manha: professoresAusentes.filter((p) => p.turno === "Manhã").length,
    tarde: professoresAusentes.filter((p) => p.turno === "Tarde").length,
    noite: professoresAusentes.filter((p) => p.turno === "Noite").length,
    extensao: professoresAusentes.filter((p) => p.turno === "Extensão").length,
    integral: professoresAusentes.filter((p) => p.turno === "Integral").length,
    geral: professoresAusentes.filter((p) => p.turno === "Geral").length,
  };

  return {
    dataISO,
    dataExtenso,
    ehHoje,
    totalAusentes,
    totalAtestados,
    totalFaltasDebito,
    totalOutras,
    totalAtrasos: professoresAtrasados.length,
    professoresAusentes,
    professoresAtrasados,
    porTurno,
  };
}
