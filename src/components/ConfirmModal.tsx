import React from "react";
import { AlertTriangle, Trash2, X, UserMinus } from "lucide-react";

interface ConfirmModalProps {
  isOpen: boolean;
  tipo: "exclusao_forte" | "exclusao_registro" | "padrao";
  titulo: string;
  mensagem: string;
  detalhe?: string;
  contagemRegistros?: number;
  textoConfirmar?: string;
  textoCancelar?: string;
  onConfirmar: () => void;
  onCancelar: () => void;
  onMarcarInativoAlternativa?: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  tipo,
  titulo,
  mensagem,
  detalhe,
  contagemRegistros = 0,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  onConfirmar,
  onCancelar,
  onMarcarInativoAlternativa,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="confirm-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        id="confirm-modal-box"
        className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-4 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95"
      >
        <button
          id="btn-close-modal"
          onClick={onCancelar}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl cursor-pointer"
          aria-label="Fechar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start gap-3 mb-3 sm:mb-4 pr-6">
          <div className="p-2.5 sm:p-3 rounded-xl bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 shrink-0">
            <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-serif leading-snug">{titulo}</h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 mt-0.5">{mensagem}</p>
          </div>
        </div>

        {tipo === "exclusao_forte" && (
          <div className="my-3 sm:my-4 p-3 sm:p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
            <p className="font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Ação destrutiva e irreversível!
            </p>
            <p>
              Este funcionário possui <strong className="underline">{contagemRegistros} registro(s)</strong> no histórico do banco de horas.
              Todos os registros associados serão <strong>apagados permanentemente</strong>.
            </p>
            {onMarcarInativoAlternativa && (
              <div className="pt-2 border-t border-amber-200 dark:border-amber-800/60">
                <p className="text-neutral-700 dark:text-neutral-300 mb-2">
                  💡 <em>Sugestão para afastamentos temporários:</em> você pode apenas <strong>marcar como inativo</strong> para preservar todo o histórico de horas.
                </p>
                <button
                  id="btn-marcar-inativo-alternativa"
                  onClick={onMarcarInativoAlternativa}
                  className="w-full py-2.5 px-3 min-h-[42px] bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <UserMinus className="w-4 h-4 shrink-0" />
                  Marcar como Inativo em vez de Excluir
                </button>
              </div>
            )}
          </div>
        )}

        {detalhe && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 italic mb-3">
            {detalhe}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 mt-4 sm:mt-6 pt-3 border-t border-neutral-100 dark:border-neutral-800">
          <button
            id="btn-cancelar-modal"
            onClick={onCancelar}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors flex items-center justify-center cursor-pointer order-2 sm:order-1"
          >
            {textoCancelar}
          </button>
          <button
            id="btn-confirmar-modal"
            onClick={onConfirmar}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer order-1 sm:order-2"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            {textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
};
