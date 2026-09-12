import React, { useEffect } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

export interface ToastMessage {
  id: string;
  tipo: "sucesso" | "erro" | "alerta" | "info";
  mensagem: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      id="toast-container"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 pointer-events-none flex flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const config = {
    sucesso: {
      bg: "bg-[#edf7ed] border-[#c6e6c6] text-[#1d6e2e]",
      icon: <CheckCircle2 className="w-5 h-5 shrink-0 text-[#2e7d32]" />,
    },
    erro: {
      bg: "bg-[#fdeeed] border-[#f9cbca] text-[#b3261e]",
      icon: <XCircle className="w-5 h-5 shrink-0 text-[#b3261e]" />,
    },
    alerta: {
      bg: "bg-[#fff8e6] border-[#fce39f] text-[#8c6b00]",
      icon: <AlertTriangle className="w-5 h-5 shrink-0 text-[#c29300]" />,
    },
    info: {
      bg: "bg-[#eef3fb] border-[#cfe0f9] text-[#1956a6]",
      icon: <Info className="w-5 h-5 shrink-0 text-[#1956a6]" />,
    },
  }[toast.tipo];

  return (
    <div
      id={`toast-${toast.id}`}
      className={`pointer-events-auto flex items-center justify-between p-3.5 rounded-xl border shadow-lg transition-all animate-in fade-in slide-in-from-bottom-2 ${config.bg}`}
    >
      <div className="flex items-center gap-2.5 text-sm font-medium">
        {config.icon}
        <span>{toast.mensagem}</span>
      </div>
      <button
        id={`toast-close-${toast.id}`}
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-lg hover:bg-black/5 transition-colors"
        aria-label="Fechar notificação"
      >
        <X className="w-4 h-4 opacity-70" />
      </button>
    </div>
  );
};
