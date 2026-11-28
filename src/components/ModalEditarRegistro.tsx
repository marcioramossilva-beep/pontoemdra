import React, { useState, useEffect } from "react";
import {
  X,
  Check,
  Clock,
  Calendar,
  AlertCircle,
  FileText,
  User,
  Sparkles,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Registro, Funcionario, TipoRegistro } from "../types";
import { formatDateBR, formatMinutes, getTodayISO } from "../utils/dateUtils";

interface ModalEditarRegistroProps {
  isOpen: boolean;
  onClose: () => void;
  registro: Registro | null;
  funcionarios: Funcionario[];
  jornadaPadraoMin: number;
  onSalvar: (registroAtualizado: Registro) => Promise<boolean>;
}

export const ModalEditarRegistro: React.FC<ModalEditarRegistroProps> = ({
  isOpen,
  onClose,
  registro,
  funcionarios,
  jornadaPadraoMin,
  onSalvar,
}) => {
  const [funcionarioId, setFuncionarioId] = useState<string>("");
  const [tipo, setTipo] = useState<TipoRegistro>("atraso");
  const [data, setData] = useState<string>(getTodayISO());
  const [minutos, setMinutos] = useState<string>("15");
  const [abonada, setAbonada] = useState<boolean>(false);
  const [impactoBanco, setImpactoBanco] = useState<boolean>(true);
  const [observacao, setObservacao] = useState<string>("");
  const [substituto, setSubstituto] = useState<string>("");
  const [isSalvando, setIsSalvando] = useState<boolean>(false);
  const [erroValidacao, setErroValidacao] = useState<string>("");

  // Preenche os dados quando o registro mudar ou modal abrir
  useEffect(() => {
    if (registro) {
      setFuncionarioId(registro.funcionarioId);
      setTipo(registro.tipo);
      setData(registro.data || getTodayISO());
      setMinutos(registro.minutos ? String(registro.minutos) : "15");
      setAbonada(registro.abonada === true);
      setImpactoBanco(registro.impactoBanco !== false);
      setObservacao(registro.observacao || "");
      setSubstituto(registro.substituto || "");
      setErroValidacao("");
    }
  }, [registro, isOpen]);

  if (!isOpen || !registro) return null;

  const funcionarioSelecionado = funcionarios.find((f) => f.id === funcionarioId);

  // Calcula jornada diária do funcionário para exibição do impacto de falta
  const jornadaFuncionario =
    funcionarioSelecionado?.jornadaMin && funcionarioSelecionado.jornadaMin > 0
      ? funcionarioSelecionado.jornadaMin
      : jornadaPadraoMin;

  // Calcula efeito prévio das alterações
  const calcularEfeitoPreview = (): number => {
    switch (tipo) {
      case "atraso":
      case "saida_antecipada": {
        const m = Number(minutos);
        return m > 0 ? -m : 0;
      }
      case "falta":
        if (abonada) return 0;
        if (impactoBanco === false) return 0;
        return -jornadaFuncionario;
      case "negociacao_credito": {
        const m = Number(minutos);
        return m > 0 ? m : 0;
      }
      case "negociacao_debito": {
        const m = Number(minutos);
        return m > 0 ? -m : 0;
      }
      case "ajuste": {
        const m = Number(minutos);
        return !isNaN(m) ? m : 0;
      }
      default:
        return 0;
    }
  };

  const efeitoPreview = calcularEfeitoPreview();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroValidacao("");

    if (!funcionarioId) {
      setErroValidacao("Selecione o servidor responsável pelo registro.");
      return;
    }

    if (!data) {
      setErroValidacao("Informe uma data válida.");
      return;
    }

    if (tipo !== "falta") {
      const numMin = Number(minutos);
      if (isNaN(numMin) || numMin <= 0) {
        setErroValidacao("Informe a quantidade de minutos maior que zero.");
        return;
      }
    }

    const regAtualizado: Registro = {
      ...registro,
      funcionarioId,
      tipo,
      data,
      minutos: tipo === "falta" ? null : Number(minutos),
      abonada: tipo === "falta" ? abonada : null,
      impactoBanco: tipo === "falta" ? (abonada ? null : impactoBanco) : null,
      observacao: observacao.trim(),
      substituto: tipo === "falta" && substituto.trim() ? substituto.trim() : undefined,
    };

    setIsSalvando(true);
    const sucesso = await onSalvar(regAtualizado);
    setIsSalvando(false);

    if (sucesso) {
      onClose();
    }
  };

  return (
    <div
      id="modal-editar-registro-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSalvando) onClose();
      }}
    >
      <div
        id="modal-editar-registro-content"
        className="bg-white dark:bg-[#1e221b] w-full max-w-lg rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden my-auto"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-[#f4f7f2] dark:bg-[#252a22]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#165131]/10 dark:bg-[#165131]/30 text-[#165131] dark:text-[#7ad48f] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                Editar Registro
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Modifique a data, tipo, minutos ou observações do lançamento
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-editar-reg"
            type="button"
            onClick={onClose}
            disabled={isSalvando}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors"
            title="Fechar"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[calc(85vh-120px)] overflow-y-auto">
          {erroValidacao && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{erroValidacao}</span>
            </div>
          )}

          {/* Servidor */}
          <div>
            <label
              htmlFor="edit-reg-servidor"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
            >
              Servidor Vinculado:
            </label>
            <select
              id="edit-reg-servidor"
              value={funcionarioId}
              onChange={(e) => setFuncionarioId(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            >
              {funcionarios.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome} {f.cargo ? `— ${f.cargo}` : ""} {!f.ativo ? "(Inativo)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Grid: Tipo de Ocorrência & Data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-reg-tipo"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Tipo de Ocorrência:
              </label>
              <select
                id="edit-reg-tipo"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoRegistro)}
                className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131]"
              >
                <option value="atraso">Atraso na Entrada (-)</option>
                <option value="saida_antecipada">Saída Antecipada (-)</option>
                <option value="falta">Falta / Atestado (dia inteiro)</option>
                <option value="negociacao_credito">Compensação cumprida (+)</option>
                <option value="negociacao_debito">Compensação a repor (-)</option>
                <option value="ajuste">Ajuste Manual</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-reg-data"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Data da Ocorrência:
              </label>
              <input
                id="edit-reg-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
                className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131]"
              />
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                Formatado: <strong>{formatDateBR(data)}</strong>
              </span>
            </div>
          </div>

          {/* Se for minutos (atraso, saída, compensações, ajuste) */}
          {tipo !== "falta" && (
            <div className="space-y-1.5 p-3 rounded-xl bg-neutral-50 dark:bg-[#161814]/60 border border-[#ccd8bf] dark:border-[#3b4437]">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="edit-reg-minutos"
                  className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-[#165131] dark:text-[#7ad48f]" />
                  Tempo em Minutos:
                </label>
                <span className="text-xs font-mono font-bold text-[#165131] dark:text-[#7ad48f]">
                  {formatMinutes(Number(minutos) || 0)}
                </span>
              </div>
              <input
                id="edit-reg-minutos"
                type="number"
                min="1"
                step="1"
                value={minutos}
                onChange={(e) => setMinutos(e.target.value)}
                placeholder="Ex.: 15, 30, 60"
                className="w-full text-xs p-2.5 rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#165131]"
              />

              {/* Botões rápidos de tempo */}
              <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                <span className="text-[10px] text-neutral-500">Atalhos:</span>
                {[15, 30, 45, 60, 120, 240].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinutos(String(m))}
                    className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                      minutos === String(m)
                        ? "bg-[#165131] text-white border-[#165131] font-bold"
                        : "bg-white dark:bg-[#252a22] text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    {m < 60 ? `${m}m` : `${m / 60}h`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Configurações específicas para Falta / Atestado */}
          {tipo === "falta" && (
            <div className="p-3.5 bg-neutral-50 dark:bg-[#161814]/60 rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] space-y-3">
              <label className="flex items-start gap-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer">
                <input
                  id="edit-reg-abonada"
                  type="checkbox"
                  checked={abonada}
                  onChange={(e) => setAbonada(e.target.checked)}
                  className="mt-0.5 rounded text-[#165131] focus:ring-[#165131] w-4 h-4 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Falta Abonada (Atestado Médico / Licença Comprovada)
                  </span>
                  <span className="text-[10px] font-normal text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    Não acarreta débito de horas nem desconto no banco de horas.
                  </span>
                </div>
              </label>

              {/* Se a falta NÃO for abonada, escolher o destino do desconto */}
              {!abonada && (
                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                  <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                    Destino do Débito desta Falta:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      id="btn-edit-destino-banco"
                      type="button"
                      onClick={() => setImpactoBanco(true)}
                      className={`p-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                        impactoBanco
                          ? "bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 shadow-2xs"
                          : "bg-white dark:bg-[#1e221b] border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100"
                      }`}
                    >
                      <div className="font-semibold text-xs">Banco de Horas</div>
                      <div className="text-[10px] font-normal opacity-80 mt-0.5">
                        Debita {formatMinutes(jornadaFuncionario)} do saldo
                      </div>
                    </button>

                    <button
                      id="btn-edit-destino-assumir"
                      type="button"
                      onClick={() => setImpactoBanco(false)}
                      className={`p-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                        !impactoBanco
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 shadow-2xs"
                          : "bg-white dark:bg-[#1e221b] border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100"
                      }`}
                    >
                      <div className="font-semibold text-xs">Assumir Falta</div>
                      <div className="text-[10px] font-normal opacity-80 mt-0.5">
                        Desconto em folha (saldo 0 min)
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Substituto pedagógico */}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <label
                  htmlFor="edit-reg-substituto"
                  className="block text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1 flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5 text-neutral-500" />
                  Substituto Pedagógico (opcional):
                </label>
                <input
                  id="edit-reg-substituto"
                  type="text"
                  value={substituto}
                  onChange={(e) => setSubstituto(e.target.value)}
                  placeholder="Nome do professor ou servidor substituto"
                  className="w-full text-xs p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131]"
                />
              </div>
            </div>
          )}

          {/* Observação / Descrição */}
          <div>
            <label
              htmlFor="edit-reg-obs"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
            >
              Observação / Justificativa:
            </label>
            <input
              id="edit-reg-obs"
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: Atestado médico, 0538 - Licença Médica, Trânsito, Compensação..."
              className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#165131]"
            />
          </div>

          {/* Card de Impacto no Saldo em Tempo Real */}
          <div className="p-3 rounded-xl bg-neutral-100/70 dark:bg-[#252a22] border border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium">
              Impacto no Banco de Horas:
            </span>
            <span
              className={`font-mono font-bold text-xs px-2 py-0.5 rounded-md ${
                efeitoPreview > 0
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : efeitoPreview < 0
                  ? "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                  : "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              {formatMinutes(efeitoPreview)}
            </span>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              id="btn-cancelar-edicao-reg"
              type="button"
              onClick={onClose}
              disabled={isSalvando}
              className="px-4 py-2.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              id="btn-salvar-edicao-reg"
              type="submit"
              disabled={isSalvando}
              className="px-5 py-2.5 bg-[#165131] hover:bg-[#114026] text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {isSalvando ? "Salvando alterações..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
