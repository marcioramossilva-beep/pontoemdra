import React, { useState } from "react";
import { UserCheck, X, Check, Search, AlertCircle, Sparkles } from "lucide-react";
import { Funcionario } from "../types";

interface ModalDesignarSubstitutoProps {
  isOpen: boolean;
  onClose: () => void;
  servidorAusenteNome: string;
  dataAusenciaBR: string;
  substitutoAtual?: string | null;
  registroIds: string[];
  funcionariosAtivos: Funcionario[];
  onConfirmar: (registroIds: string[], nomeSubstituto: string) => Promise<boolean>;
}

export const ModalDesignarSubstituto: React.FC<ModalDesignarSubstitutoProps> = ({
  isOpen,
  onClose,
  servidorAusenteNome,
  dataAusenciaBR,
  substitutoAtual,
  registroIds,
  funcionariosAtivos,
  onConfirmar,
}) => {
  const [nomeSubstituto, setNomeSubstituto] = useState(substitutoAtual || "");
  const [busca, setBusca] = useState("");
  const [isSalvando, setIsSalvando] = useState(false);

  if (!isOpen) return null;

  const servidoresFiltrados = funcionariosAtivos.filter(
    (f) =>
      f.nome.toLowerCase().includes(busca.toLowerCase()) &&
      f.nome.toLowerCase() !== servidorAusenteNome.toLowerCase()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeSubstituto.trim()) return;
    setIsSalvando(true);
    const ok = await onConfirmar(registroIds, nomeSubstituto.trim());
    setIsSalvando(false);
    if (ok) {
      onClose();
    }
  };

  const handleSelecionarServidor = (nome: string) => {
    setNomeSubstituto(nome);
  };

  const handleRemoverSubstituto = async () => {
    setIsSalvando(true);
    const ok = await onConfirmar(registroIds, "");
    setIsSalvando(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      id="modal-designar-substituto-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        id="modal-designar-substituto-content"
        className="bg-white dark:bg-[#1e221b] w-full max-w-lg rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-[#f4f7f2] dark:bg-[#252a22]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#165131]/10 text-[#165131] dark:text-[#7ad48f] flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                Designar Substituto Pedagógico
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Escalar cobertura de aula para ausência prevista
              </p>
            </div>
          </div>
          <button
            id="btn-fechar-modal-substituto"
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informações da Ausência */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
            <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              Ausência de: <span className="font-bold">{servidorAusenteNome}</span>
            </div>
            <div className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              Data / Período: <span className="font-bold">{dataAusenciaBR}</span>
              {registroIds.length > 1 && (
                <span className="ml-2 font-normal text-[11px] bg-amber-200/70 dark:bg-amber-900/60 px-1.5 py-0.5 rounded">
                  {registroIds.length} dias cobertos pelo afastamento
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="input-nome-substituto"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Nome do Professor Substituto
              </label>
              <input
                id="input-nome-substituto"
                type="text"
                value={nomeSubstituto}
                onChange={(e) => setNomeSubstituto(e.target.value)}
                placeholder="Ex.: Prof. Carlos Eduardo ou selecione abaixo"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#165131]"
              />
            </div>

            {/* Sugestão de Servidores Ativos da Escola */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#165131] dark:text-[#7ad48f]" />
                  Selecionar da equipe docente da EMDRA:
                </span>
              </div>
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar professor por nome..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                />
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1 pr-1 border border-neutral-200 dark:border-neutral-800 rounded-xl p-1.5 bg-neutral-50/50 dark:bg-neutral-900/40">
                {servidoresFiltrados.slice(0, 10).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelecionarServidor(f.nome)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                      nomeSubstituto === f.nome
                        ? "bg-[#165131] text-white font-bold"
                        : "hover:bg-neutral-200/60 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                    }`}
                  >
                    <span>{f.nome}</span>
                    <span
                      className={`text-[10px] ${
                        nomeSubstituto === f.nome
                          ? "text-emerald-100"
                          : "text-neutral-400"
                      }`}
                    >
                      {f.cargo}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Ações */}
            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
              {substitutoAtual ? (
                <button
                  id="btn-remover-substituto"
                  type="button"
                  disabled={isSalvando}
                  onClick={handleRemoverSubstituto}
                  className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 font-semibold px-2 py-1"
                >
                  Remover Substituto
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  id="btn-cancelar-substituto"
                  type="button"
                  onClick={onClose}
                  disabled={isSalvando}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  id="btn-salvar-substituto"
                  type="submit"
                  disabled={isSalvando || !nomeSubstituto.trim()}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#165131] hover:bg-[#124227] disabled:opacity-50 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isSalvando ? "Salvando..." : "Confirmar Substituto"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
