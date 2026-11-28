import React, { useState } from "react";
import { 
  Sparkles, 
  RefreshCw, 
  ArrowUpCircle, 
  X, 
  CheckCircle2, 
  ShieldCheck, 
  Info 
} from "lucide-react";
import { VersionInfo } from "../utils/useAppUpdate";

interface UpdateNotificationAlertProps {
  updateAvailable: boolean;
  onApplyUpdate: () => void;
  onDismiss: () => void;
  isDismissed?: boolean;
  newVersionInfo?: VersionInfo | null;
  currentVersion: string;
}

export const UpdateNotificationAlert: React.FC<UpdateNotificationAlertProps> = ({
  updateAvailable,
  onApplyUpdate,
  onDismiss,
  isDismissed = false,
  newVersionInfo,
  currentVersion,
}) => {
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [showDetails, setShowDetails] = useState<boolean>(false);

  if (!updateAvailable || isDismissed) {
    return null;
  }

  const handleUpdate = () => {
    setIsUpdating(true);
    setTimeout(() => {
      onApplyUpdate();
    }, 200);
  };

  return (
    <aside
      id="alerta-atualizacao-sistema"
      aria-label="Notificação de atualização do sistema"
      className="fixed bottom-20 sm:bottom-6 left-3 right-3 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-slideUp"
    >
      <div className="bg-[#165131] dark:bg-[#123d24] text-white rounded-2xl shadow-2xl border border-[#2b6d47] p-4 space-y-3">
        {/* Cabeçalho do Alerta */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-[#a3e635]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                  Nova Atualização Pronta
                </span>
                {newVersionInfo?.version && (
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded font-mono">
                    v{newVersionInfo.version}
                  </span>
                )}
              </div>
              <h4 className="text-sm font-bold text-white font-serif">
                Ponto da EMDRA Atualizado
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            title="Lembrar mais tarde"
            className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar alerta de atualização"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Descrição */}
        <p className="text-xs text-white/90 leading-relaxed">
          Uma nova versão do sistema com melhorias de segurança, sincronização e estabilidade foi baixada e está pronta para ser aplicada.
        </p>

        {/* Destaques (se houver) */}
        {newVersionInfo?.highlights && newVersionInfo.highlights.length > 0 && (
          <div className="bg-black/15 rounded-xl p-2.5 space-y-1 text-[11px] text-white/80 border border-white/10">
            <div className="flex items-center gap-1 font-semibold text-white/90">
              <CheckCircle2 className="w-3 h-3 text-[#a3e635]" />
              <span>O que há de novo:</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-white/80 pl-1 text-[10.5px]">
              {newVersionInfo.highlights.slice(0, 3).map((item, idx) => (
                <li key={idx} className="truncate">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Botões de Ação */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs text-white/75 hover:text-white hover:underline px-2 py-1.5 rounded cursor-pointer transition-colors"
          >
            Lembrar Depois
          </button>

          <button
            type="button"
            id="btn-aplicar-atualizacao-imediata"
            onClick={handleUpdate}
            disabled={isUpdating}
            className="py-2 px-3.5 bg-[#a3e635] hover:bg-[#bef264] active:scale-95 text-[#133c24] rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? "animate-spin" : ""}`} />
            <span>{isUpdating ? "Reiniciando..." : "Atualizar Agora"}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
