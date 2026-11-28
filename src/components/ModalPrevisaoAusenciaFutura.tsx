import React, { useState } from "react";
import {
  Calendar,
  Clock,
  X,
  Check,
  UserCheck,
  AlertTriangle,
  Stethoscope,
  Info,
} from "lucide-react";
import { Funcionario, Registro, TipoRegistro } from "../types";
import { addDaysUTC, formatDateBR, getTodayISO } from "../utils/dateUtils";

interface ModalPrevisaoAusenciaFuturaProps {
  isOpen: boolean;
  onClose: () => void;
  funcionariosAtivos: Funcionario[];
  dataInicialSugerida?: string;
  onSalvar: (novosRegistros: Registro[]) => Promise<boolean>;
}

export const ModalPrevisaoAusenciaFutura: React.FC<ModalPrevisaoAusenciaFuturaProps> = ({
  isOpen,
  onClose,
  funcionariosAtivos,
  dataInicialSugerida,
  onSalvar,
}) => {
  const hoje = getTodayISO();
  const dataPadrao = dataInicialSugerida || addDaysUTC(hoje, 1);

  const [funcionarioId, setFuncionarioId] = useState<string>(
    funcionariosAtivos[0]?.id || ""
  );
  const [dataInicio, setDataInicio] = useState<string>(dataPadrao);
  const [duracaoDias, setDuracaoDias] = useState<number>(1);
  const [tipoAusencia, setTipoAusencia] = useState<
    "atestado" | "geser" | "tre" | "falta_debito" | "pericia" | "outro"
  >("atestado");
  const [substituto, setSubstituto] = useState<string>("");
  const [observacao, setObservacao] = useState<string>("");
  const [isSalvando, setIsSalvando] = useState<boolean>(false);

  if (!isOpen) return null;

  const dataFimCalculada = addDaysUTC(dataInicio, Math.max(1, duracaoDias) - 1);
  const dataRetornoCalculada = addDaysUTC(dataFimCalculada, 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!funcionarioId || !dataInicio) return;

    setIsSalvando(true);
    const now = new Date().toISOString();
    const novosRegistros: Registro[] = [];

    const ehAbonada = tipoAusencia !== "falta_debito";
    const impactoBanco = tipoAusencia === "falta_debito"; // Se debita banco de horas

    let textoTipoPadrao = "Atestado Médico";
    if (tipoAusencia === "geser") textoTipoPadrao = "Licença Médica GESER";
    else if (tipoAusencia === "tre") textoTipoPadrao = "TRE - Ausência Justificada (Folga Eleitoral)";
    else if (tipoAusencia === "falta_debito") textoTipoPadrao = "Falta Programada a Repor";
    else if (tipoAusencia === "pericia") textoTipoPadrao = "Perícia Médica Agendada";

    const obsBase = observacao.trim()
      ? `${textoTipoPadrao}: ${observacao.trim()}`
      : textoTipoPadrao;

    const dias = Math.max(1, duracaoDias);

    for (let diaIdx = 0; diaIdx < dias; diaIdx++) {
      const dataDia = addDaysUTC(dataInicio, diaIdx);
      let obsFinal = obsBase;
      if (dias > 1) {
        obsFinal = `${obsBase} (dia ${diaIdx + 1} de ${dias})`;
      }

      novosRegistros.push({
        id: `reg-prev-${Date.now()}-${diaIdx}-${Math.random().toString(36).slice(2, 7)}`,
        funcionarioId,
        tipo: "falta",
        data: dataDia,
        minutos: null,
        abonada: ehAbonada,
        substituto: substituto.trim() || null,
        impactoBanco,
        observacao: obsFinal,
        origem: "manual",
        criadoEm: now,
        excluidoEm: null,
      });
    }

    const sucesso = await onSalvar(novosRegistros);
    setIsSalvando(false);
    if (sucesso) {
      onClose();
    }
  };

  return (
    <div
      id="modal-previsao-ausencia-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        id="modal-previsao-ausencia-content"
        className="bg-white dark:bg-[#1e221b] w-full max-w-lg rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-[#f4f7f2] dark:bg-[#252a22]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#165131]/10 text-[#165131] dark:text-[#7ad48f] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                Lançar Previsão de Ausência Futura
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Agendar afastamento ou falta prevista para os próximos dias
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-previsao"
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Selecionar Professor */}
          <div>
            <label
              htmlFor="select-previsao-servidor"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Professor / Servidor
            </label>
            <select
              id="select-previsao-servidor"
              value={funcionarioId}
              onChange={(e) => setFuncionarioId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              {funcionariosAtivos.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome} — {f.cargo}
                </option>
              ))}
            </select>
          </div>

          {/* Tipo de Ausência */}
          <div>
            <label
              htmlFor="select-previsao-tipo"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Tipo de Ausência Prevista
            </label>
            <select
              id="select-previsao-tipo"
              value={tipoAusencia}
              onChange={(e) => setTipoAusencia(e.target.value as any)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              <option value="atestado">🏥 Atestado Médico (Ausência Justificada / Abonada)</option>
              <option value="tre">🗳️ TRE - Ausência Justificada (Convocação Eleitoral / Folga TRE)</option>
              <option value="geser">🏛️ Licença Saúde GESER (Abonada)</option>
              <option value="pericia">🩺 Perícia Médica Oficial Agendada</option>
              <option value="falta_debito">⚠️ Falta Programada Particular (Gera Débito / a Repor)</option>
              <option value="outro">📝 Outro Afastamento Justificado</option>
            </select>
            {tipoAusencia === "tre" && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
                <span className="text-base">🗳️</span>
                <div className="leading-relaxed">
                  <strong>Ausência Justificada por Convocação do TRE:</strong> Dispensa legal por serviços prestados à Justiça Eleitoral (Art. 98 da Lei Federal nº 9.504/97). Não desconta do banco de horas nem acarreta prejuízo remuneratório.
                </div>
              </div>
            )}
          </div>

          {/* Data Início e Duração */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="input-previsao-data-inicio"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                A partir de (Data Início)
              </label>
              <input
                id="input-previsao-data-inicio"
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
              />
            </div>

            <div>
              <label
                htmlFor="input-previsao-duracao"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Duração (dias corridos)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="input-previsao-duracao"
                  type="number"
                  min="1"
                  max="90"
                  value={duracaoDias}
                  onChange={(e) => setDuracaoDias(Math.max(1, parseInt(e.target.value) || 1))}
                  required
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
                <div className="flex gap-1 shrink-0">
                  {[1, 3, 5, 10, 15].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDuracaoDias(d)}
                      className={`px-2 py-1 text-xs rounded-lg border transition-colors ${
                        duracaoDias === d
                          ? "bg-[#165131] text-white border-[#165131] font-bold"
                          : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Resumo do Período */}
          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60 flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-300">
            <div>
              Período: <span className="font-bold text-neutral-900 dark:text-white">{formatDateBR(dataInicio)}</span>
              {duracaoDias > 1 && (
                <> até <span className="font-bold text-neutral-900 dark:text-white">{formatDateBR(dataFimCalculada)}</span></>
              )}
            </div>
            <div className="text-right">
              Retorno previsto: <span className="font-bold text-[#165131] dark:text-[#7ad48f]">{formatDateBR(dataRetornoCalculada)}</span>
            </div>
          </div>

          {/* Substituto Designado */}
          <div>
            <label
              htmlFor="input-previsao-substituto"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Professor Substituto (Opcional)
            </label>
            <input
              id="input-previsao-substituto"
              type="text"
              value={substituto}
              onChange={(e) => setSubstituto(e.target.value)}
              placeholder="Ex.: Prof. Carlos ou deixe vazio se ainda a definir"
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
            />
          </div>

          {/* Observações */}
          <div>
            <label
              htmlFor="input-previsao-obs"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Observações / Detalhes (CID, Protocolo, Notificação)
            </label>
            <textarea
              id="input-previsao-obs"
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: Apresentou atestado médico com antecedência para cirurgia eletiva..."
              className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
            />
          </div>

          {/* Ações */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              id="btn-cancelar-previsao"
              type="button"
              onClick={onClose}
              disabled={isSalvando}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              id="btn-confirmar-previsao"
              type="submit"
              disabled={isSalvando}
              className="px-4 py-2 text-xs font-bold text-white bg-[#165131] hover:bg-[#124227] disabled:opacity-50 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              {isSalvando ? "Agendando..." : "Confirmar Previsão"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
