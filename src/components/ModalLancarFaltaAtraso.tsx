import React, { useState, useEffect } from "react";
import {
  X,
  Check,
  Calendar,
  Clock,
  AlertTriangle,
  Stethoscope,
  Vote,
  FileText,
  UserCheck,
  Building,
  User,
  PlusCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Funcionario, Registro, TipoRegistro } from "../types";
import { getTodayISO, addDaysUTC, formatDateBR, formatMinutes } from "../utils/dateUtils";

interface ModalLancarFaltaAtrasoProps {
  isOpen: boolean;
  onClose: () => void;
  funcionario: Funcionario | null;
  todosFuncionarios: Funcionario[];
  jornadaPadraoMin: number;
  onSalvarRegistros: (
    novosRegistros: Registro[],
    novosFuncionarios: Funcionario[]
  ) => Promise<boolean>;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
}

export type CategoriaFaltaRapida =
  | "atestado"
  | "falta_debito"
  | "falta_assumida"
  | "tre"
  | "geser"
  | "outra";

export const ModalLancarFaltaAtraso: React.FC<ModalLancarFaltaAtrasoProps> = ({
  isOpen,
  onClose,
  funcionario,
  todosFuncionarios,
  jornadaPadraoMin,
  onSalvarRegistros,
  onShowToast,
}) => {
  const [tipoOcorrencia, setTipoOcorrencia] = useState<"falta" | "atraso" | "saida_antecipada" | "credito">("falta");
  const [categoriaFalta, setCategoriaFalta] = useState<CategoriaFaltaRapida>("atestado");
  const [data, setData] = useState<string>(getTodayISO());
  const [duracaoDias, setDuracaoDias] = useState<number>(1);
  const [minutos, setMinutos] = useState<string>("15");
  const [horarioChegada, setHorarioChegada] = useState<string>("");
  const [substituto, setSubstituto] = useState<string>("");
  const [observacao, setObservacao] = useState<string>("");
  const [impactoBancoPersonalizado, setImpactoBancoPersonalizado] = useState<boolean>(true);
  const [isSalvando, setIsSalvando] = useState<boolean>(false);

  // Inicializa quando abre ou troca de funcionário
  useEffect(() => {
    if (isOpen) {
      setData(getTodayISO());
      setDuracaoDias(1);
      setMinutos("15");
      setHorarioChegada("");
      setSubstituto("");
      setObservacao("");
      setIsSalvando(false);
    }
  }, [isOpen, funcionario]);

  if (!isOpen || !funcionario) return null;

  const jornadaFuncionario =
    funcionario.jornadaMin && funcionario.jornadaMin > 0
      ? funcionario.jornadaMin
      : jornadaPadraoMin;

  // Atalhos de datas
  const setHoje = () => setData(getTodayISO());
  const setOntem = () => setData(addDaysUTC(getTodayISO(), -1));

  // Cálculo de efeito prévio em minutos no banco de horas
  const calcularPrevisaoImpacto = (): { minutos: number; descricao: string; cor: string } => {
    if (tipoOcorrencia === "falta") {
      if (categoriaFalta === "atestado") {
        return {
          minutos: 0,
          descricao: `0 min (Falta abonada por atestado médico em ${duracaoDias} dia(s), sem débito no banco)`,
          cor: "text-emerald-600 dark:text-emerald-400",
        };
      }
      if (categoriaFalta === "falta_assumida") {
        return {
          minutos: 0,
          descricao: `0 min (Falta assumida com desconto direto em folha, sem débito no banco de horas)`,
          cor: "text-neutral-600 dark:text-neutral-400",
        };
      }
      if (categoriaFalta === "tre" || categoriaFalta === "geser") {
        return {
          minutos: 0,
          descricao: `0 min (Dispensa legal / convocação oficial abonada)`,
          cor: "text-blue-600 dark:text-blue-400",
        };
      }
      // Falta com débito no banco
      const debitoTotal = -jornadaFuncionario * duracaoDias;
      return {
        minutos: debitoTotal,
        descricao: `${formatMinutes(debitoTotal)} no banco de horas (${duracaoDias} dia(s) × ${jornadaFuncionario / 60}h/dia)`,
        cor: "text-red-600 dark:text-red-400",
      };
    }

    if (tipoOcorrencia === "atraso") {
      const m = Number(minutos) || 0;
      if (!impactoBancoPersonalizado) {
        return {
          minutos: 0,
          descricao: "0 min (Atraso justificado sem impacto no banco de horas)",
          cor: "text-neutral-600 dark:text-neutral-400",
        };
      }
      return {
        minutos: -m,
        descricao: `${formatMinutes(-m)} deduzidos do banco de horas`,
        cor: "text-amber-600 dark:text-amber-400",
      };
    }

    if (tipoOcorrencia === "saida_antecipada") {
      const m = Number(minutos) || 0;
      return {
        minutos: -m,
        descricao: `${formatMinutes(-m)} deduzidos do banco por saída antecipada`,
        cor: "text-orange-600 dark:text-orange-400",
      };
    }

    if (tipoOcorrencia === "credito") {
      const m = Number(minutos) || 0;
      return {
        minutos: m,
        descricao: `+${formatMinutes(m)} creditados no banco de horas`,
        cor: "text-emerald-600 dark:text-emerald-400",
      };
    }

    return { minutos: 0, descricao: "Sem alteração calculada", cor: "text-neutral-500" };
  };

  const impactoInfo = calcularPrevisaoImpacto();

  // Submissão do lançamento
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) {
      onShowToast("alerta", "Selecione a data da ocorrência.");
      return;
    }

    setIsSalvando(true);
    const now = new Date().toISOString();
    const novosRegistros: Registro[] = [];

    try {
      if (tipoOcorrencia === "falta") {
        const isAtestado = categoriaFalta === "atestado";
        const isTRE = categoriaFalta === "tre";
        const isGESER = categoriaFalta === "geser";
        const isAssumida = categoriaFalta === "falta_assumida";

        const ehAbonada = isAtestado || isTRE || isGESER;
        const impactoBanco = isAssumida ? false : isAtestado || isTRE || isGESER ? false : true;

        // Número de dias corridos
        const diasEfetivos = duracaoDias > 1 ? duracaoDias : 1;

        for (let diaIdx = 0; diaIdx < diasEfetivos; diaIdx++) {
          const dataDia = addDaysUTC(data, diaIdx);
          let obsFinal = observacao.trim();

          if (isTRE) {
            if (!obsFinal) {
              obsFinal = "Convocação / Folga Eleitoral TRE";
            } else if (!obsFinal.toLowerCase().includes("tre")) {
              obsFinal = `TRE - Convocação / Folga: ${obsFinal}`;
            }
          } else if (isGESER) {
            if (!obsFinal) {
              obsFinal = "GESER - Perícia Médica Oficial";
            } else if (!obsFinal.toLowerCase().includes("geser")) {
              obsFinal = `GESER: ${obsFinal}`;
            }
          } else if (isAssumida) {
            if (!obsFinal) {
              obsFinal = "Falta Assumida (Desconto direto em folha de pagamento)";
            }
          } else if (isAtestado) {
            if (!obsFinal) {
              obsFinal = "Atestado Médico / Licença";
            }
          }

          if (diasEfetivos > 1) {
            obsFinal = obsFinal
              ? `${obsFinal} (dia ${diaIdx + 1} de ${diasEfetivos})`
              : `(dia ${diaIdx + 1} de ${diasEfetivos})`;
          }

          novosRegistros.push({
            id: `reg-${Date.now()}-${diaIdx}-${Math.random().toString(36).slice(2, 7)}`,
            funcionarioId: funcionario.id,
            tipo: "falta",
            data: dataDia,
            minutos: null,
            abonada: ehAbonada,
            substituto: substituto.trim() || undefined,
            impactoBanco: impactoBanco,
            observacao: obsFinal,
            origem: "manual",
            criadoEm: now,
            excluidoEm: null,
          });
        }
      } else if (tipoOcorrencia === "atraso") {
        const m = Number(minutos);
        if (isNaN(m) || m <= 0) {
          onShowToast("alerta", "Informe os minutos de atraso válidos.");
          setIsSalvando(false);
          return;
        }

        let obsFinal = observacao.trim();
        if (horarioChegada.trim()) {
          obsFinal = obsFinal
            ? `Chegada às ${horarioChegada.trim()} - ${obsFinal}`
            : `Chegada às ${horarioChegada.trim()}`;
        }

        novosRegistros.push({
          id: `reg-${Date.now()}-0-${Math.random().toString(36).slice(2, 7)}`,
          funcionarioId: funcionario.id,
          tipo: "atraso",
          data,
          minutos: m,
          abonada: null,
          substituto: undefined,
          impactoBanco: impactoBancoPersonalizado,
          observacao: obsFinal,
          origem: "manual",
          criadoEm: now,
          excluidoEm: null,
        });
      } else if (tipoOcorrencia === "saida_antecipada") {
        const m = Number(minutos);
        if (isNaN(m) || m <= 0) {
          onShowToast("alerta", "Informe os minutos de saída antecipada.");
          setIsSalvando(false);
          return;
        }

        novosRegistros.push({
          id: `reg-${Date.now()}-0-${Math.random().toString(36).slice(2, 7)}`,
          funcionarioId: funcionario.id,
          tipo: "saida_antecipada",
          data,
          minutos: m,
          abonada: null,
          substituto: undefined,
          impactoBanco: true,
          observacao: observacao.trim(),
          origem: "manual",
          criadoEm: now,
          excluidoEm: null,
        });
      } else if (tipoOcorrencia === "credito") {
        const m = Number(minutos);
        if (isNaN(m) || m <= 0) {
          onShowToast("alerta", "Informe a quantidade de minutos a creditar.");
          setIsSalvando(false);
          return;
        }

        novosRegistros.push({
          id: `reg-${Date.now()}-0-${Math.random().toString(36).slice(2, 7)}`,
          funcionarioId: funcionario.id,
          tipo: "negociacao_credito",
          data,
          minutos: m,
          abonada: null,
          substituto: undefined,
          impactoBanco: true,
          observacao: observacao.trim() || "Compensação de crédito / Horas adicionais",
          origem: "manual",
          criadoEm: now,
          excluidoEm: null,
        });
      }

      const sucesso = await onSalvarRegistros(novosRegistros, []);
      if (sucesso) {
        const rotulo =
          tipoOcorrencia === "falta"
            ? categoriaFalta === "atestado"
              ? "Atestado médico"
              : "Falta"
            : tipoOcorrencia === "atraso"
            ? "Atraso"
            : tipoOcorrencia === "saida_antecipada"
            ? "Saída antecipada"
            : "Compensação";

        onShowToast(
          "sucesso",
          `${rotulo} lançada com sucesso para ${funcionario.nome.split(" ")[0]}!`
        );
        onClose();
      } else {
        onShowToast("erro", "Erro ao salvar lançamento. Tente novamente.");
      }
    } catch (err: any) {
      console.error("Erro ao registrar:", err);
      onShowToast("erro", "Ocorreu um erro ao salvar o registro.");
    } finally {
      setIsSalvando(false);
    }
  };

  // Outros funcionários disponíveis para substituição
  const outrosFuncionarios = todosFuncionarios.filter((f) => f.id !== funcionario.id && f.ativo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d17] border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-lancar-titulo"
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 bg-[#f6f8f4] dark:bg-[#23291f] border-b border-[#e2e6dd] dark:border-[#333a2d] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#3d5028]/15 dark:bg-[#88b056]/20 text-[#3d5028] dark:text-[#88b056] flex items-center justify-center font-bold text-base shrink-0 shadow-2xs">
              {funcionario.nome.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3d5028] dark:text-[#88b056]">
                  Lançar Ocorrência / Ponto
                </span>
                {funcionario.bm && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 rounded font-mono">
                    BM {funcionario.bm}
                  </span>
                )}
              </div>
              <h3 id="modal-lancar-titulo" className="font-bold text-base text-neutral-900 dark:text-neutral-100">
                {funcionario.nome}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {funcionario.cargo || "Servidor"} • Turno {funcionario.turno || "Manhã"} • {jornadaFuncionario / 60}h/dia
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas Rápidas de Tipo de Registro */}
        <div className="p-4 sm:p-5 pb-2">
          <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-2">
            Tipo de Lançamento
          </label>
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-neutral-100 dark:bg-[#252b21] rounded-2xl">
            <button
              type="button"
              onClick={() => setTipoOcorrencia("falta")}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                tipoOcorrencia === "falta"
                  ? "bg-red-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Falta</span>
            </button>

            <button
              type="button"
              onClick={() => setTipoOcorrencia("atraso")}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                tipoOcorrencia === "atraso"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Atraso</span>
            </button>

            <button
              type="button"
              onClick={() => setTipoOcorrencia("saida_antecipada")}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                tipoOcorrencia === "saida_antecipada"
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <TrendingDown className="w-4 h-4" />
              <span>Saída</span>
            </button>

            <button
              type="button"
              onClick={() => setTipoOcorrencia("credito")}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                tipoOcorrencia === "credito"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Crédito</span>
            </button>
          </div>
        </div>

        {/* Formulário Interativo */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 pt-2 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* 1. Seleção de Categoria (Se for Falta) */}
          {tipoOcorrencia === "falta" && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                Categoria da Ausência
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCategoriaFalta("atestado")}
                  className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    categoriaFalta === "atestado"
                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500"
                      : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#20251c] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300"
                  }`}
                >
                  <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-xs block">Atestado / Licença Médica</span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                      Abonada • Sem débito no banco
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCategoriaFalta("falta_debito")}
                  className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    categoriaFalta === "falta_debito"
                      ? "border-red-500 bg-red-50/70 dark:bg-red-950/40 text-red-900 dark:text-red-100 ring-1 ring-red-500"
                      : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#20251c] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300"
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-xs block">Falta com Débito</span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                      Desconta a jornada do banco
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCategoriaFalta("falta_assumida")}
                  className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    categoriaFalta === "falta_assumida"
                      ? "border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 ring-1 ring-neutral-700"
                      : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#20251c] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300"
                  }`}
                >
                  <FileText className="w-4 h-4 text-neutral-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-xs block">Falta Assumida (Folha)</span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                      Desconto em folha • Sem débito no banco
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCategoriaFalta("tre")}
                  className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    categoriaFalta === "tre"
                      ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 ring-1 ring-blue-500"
                      : "border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#20251c] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300"
                  }`}
                >
                  <Vote className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-xs block">Convocação TRE / Folga</span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                      Abonada por lei eleitoral
                    </span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* 2. Campo de Data com Atalhos Hoje / Ontem */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="input-data-ocorrencia" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                Data {tipoOcorrencia === "falta" && duracaoDias > 1 ? "Inicial" : "da Ocorrência"}
              </label>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={setHoje}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 cursor-pointer"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={setOntem}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 cursor-pointer"
                >
                  Ontem
                </button>
              </div>
            </div>
            <div className="relative">
              <input
                id="input-data-ocorrencia"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#3d5028] dark:focus:ring-[#88b056] text-neutral-900 dark:text-neutral-100"
              />
            </div>
          </div>

          {/* 3. Duração em Dias (Apenas para Falta) */}
          {tipoOcorrencia === "falta" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="input-duracao-dias" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Duração da Ausência
                </label>
                <span className="text-xs text-neutral-500 font-mono">
                  {duracaoDias === 1 ? "1 dia único" : `${duracaoDias} dias consecutivos`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  {[1, 2, 3, 5, 7, 10, 15].map((d) => (
                    <button
                      key={`btn-dia-${d}`}
                      type="button"
                      onClick={() => setDuracaoDias(d)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        duracaoDias === d
                          ? "bg-[#3d5028] text-white dark:bg-[#88b056] dark:text-[#181a15]"
                          : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <div className="w-20">
                  <input
                    id="input-duracao-dias"
                    type="number"
                    min="1"
                    max="60"
                    value={duracaoDias}
                    onChange={(e) => setDuracaoDias(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 text-xs text-center bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>
              {duracaoDias > 1 && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 italic">
                  Serão gerados {duracaoDias} registros diários consecutivos a partir de {formatDateBR(data)} até {formatDateBR(addDaysUTC(data, duracaoDias - 1))}.
                </p>
              )}
            </div>
          )}

          {/* 4. Minutos (Para Atraso, Saída Antecipada ou Crédito) */}
          {(tipoOcorrencia === "atraso" || tipoOcorrencia === "saida_antecipada" || tipoOcorrencia === "credito") && (
            <div className="space-y-2">
              <label htmlFor="input-minutos" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                Quantidade de Minutos
              </label>

              {/* Botões Rápidos */}
              <div className="flex flex-wrap gap-1.5">
                {[10, 15, 20, 30, 45, 60, 90, 120].map((m) => (
                  <button
                    key={`min-btn-${m}`}
                    type="button"
                    onClick={() => setMinutos(String(m))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                      minutos === String(m)
                        ? "bg-[#3d5028] text-white dark:bg-[#88b056] dark:text-[#181a15]"
                        : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200"
                    }`}
                  >
                    {m < 60 ? `${m}m` : `${m / 60}h${m % 60 ? `${m % 60}m` : ""}`}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label htmlFor="input-minutos" className="text-[11px] text-neutral-500 block mb-1">
                    Minutos exatos
                  </label>
                  <input
                    id="input-minutos"
                    type="number"
                    min="1"
                    max="600"
                    value={minutos}
                    onChange={(e) => setMinutos(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-xl font-mono font-bold"
                    placeholder="15"
                  />
                </div>

                {tipoOcorrencia === "atraso" && (
                  <div>
                    <label htmlFor="input-horario-chegada" className="text-[11px] text-neutral-500 block mb-1">
                      Horário de chegada (opcional)
                    </label>
                    <input
                      id="input-horario-chegada"
                      type="time"
                      value={horarioChegada}
                      onChange={(e) => setHorarioChegada(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. Substituto(a) Opcional (Para faltas) */}
          {tipoOcorrencia === "falta" && (
            <div className="space-y-1.5">
              <label htmlFor="select-substituto" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                Substituto(a) / Cobertura (Opcional)
              </label>
              <select
                id="select-substituto"
                value={substituto}
                onChange={(e) => setSubstituto(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-800 dark:text-neutral-200 cursor-pointer"
              >
                <option value="">Nenhum substituto designado</option>
                {outrosFuncionarios.map((f) => (
                  <option key={`subst-${f.id}`} value={f.nome}>
                    {f.nome} ({f.cargo || "Servidor"} - {f.turno || "Manhã"})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 6. Observação / Justificativa */}
          <div className="space-y-1.5">
            <label htmlFor="textarea-observacao" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
              Observação / Justificativa
            </label>

            {/* Sugestões Rápidas */}
            <div className="flex flex-wrap gap-1 mb-1">
              {[
                "Consulta médica c/ atestado",
                "Atestado odontológico",
                "Declaração de comparecimento",
                "Atraso transporte público",
                "Problemas particulares",
                "Compensação autorizada",
              ].map((sugestao) => (
                <button
                  key={`sug-${sugestao}`}
                  type="button"
                  onClick={() => setObservacao((prev) => (prev ? `${prev}; ${sugestao}` : sugestao))}
                  className="text-[10px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  + {sugestao}
                </button>
              ))}
            </div>

            <textarea
              id="textarea-observacao"
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Digite o motivo, CRM do médico, número do atestado ou justificativa..."
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#23291f] border border-neutral-300 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#3d5028] dark:focus:ring-[#88b056] text-neutral-900 dark:text-neutral-100"
            />
          </div>

          {/* 7. Card com Efeito Prévia no Banco de Horas */}
          <div className="p-3 rounded-2xl bg-neutral-100 dark:bg-[#252b21] border border-neutral-200/80 dark:border-neutral-700/80 flex items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-neutral-800 dark:text-neutral-200 block">
                Impacto Calculado
              </span>
              <span className={`font-mono text-xs font-semibold ${impactoInfo.cor}`}>
                {impactoInfo.descricao}
              </span>
            </div>
            <div className="shrink-0">
              {tipoOcorrencia === "falta" && categoriaFalta === "atestado" ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  Abonada
                </span>
              ) : tipoOcorrencia === "falta" && categoriaFalta === "falta_assumida" ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200">
                  Desconto em Folha
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  Banco de Horas
                </span>
              )}
            </div>
          </div>

          {/* 8. Botões de Ação */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSalvando}
              className="px-4 py-2.5 rounded-xl text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              id="btn-confirmar-lancamento-rapido"
              type="submit"
              disabled={isSalvando}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#3d5028] hover:bg-[#2d3c1d] dark:bg-[#88b056] dark:text-[#181a15] dark:hover:bg-[#779c4a] shadow-sm flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSalvando ? (
                <span>Salvando...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Confirmar Lançamento</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
