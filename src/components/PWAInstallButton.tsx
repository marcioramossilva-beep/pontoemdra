import React, { useState } from "react";
import { Download, Smartphone, Share2, PlusSquare, X, CheckCircle2 } from "lucide-react";
import { usePWAInstall } from "../utils/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "header" | "card" | "compact";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = "header" }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Se já estiver rodando em standalone (modo app instalado)
  if (isInstalled) {
    if (variant === "compact") return null;
    return (
      <div
        id="pwa-installed-badge"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-[#e6f4ea] dark:bg-[#14331e] text-[#137333] dark:text-[#81c995] rounded-lg border border-[#ceead6] dark:border-[#1e4629]"
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>App Instalado</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        id="btn-pwa-install"
        onClick={handleClick}
        className={
          variant === "header"
            ? "flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold bg-[#165131] hover:bg-[#103e25] text-white rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer border border-[#276742]"
            : variant === "card"
            ? "flex items-center justify-center gap-2 w-full py-2.5 px-4 min-h-[44px] text-xs font-bold bg-[#165131] hover:bg-[#103e25] text-white rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
            : "flex items-center gap-1 text-[11px] font-semibold text-[#165131] dark:text-[#88b056] hover:underline cursor-pointer"
        }
        title="Instalar Ponto da EMDRA no Celular ou Computador"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="whitespace-nowrap">Salvar como App</span>
      </button>

      {/* Modal Guia de Instalação / Salvar como App */}
      {showGuide && (
        <div
          id="pwa-install-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1c221a] p-5 shadow-2xl border border-[#ccd8bf] dark:border-[#384433] space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <img
                  src="/emdra-logo.svg"
                  alt="EMDRA 40 Anos"
                  className="w-8 h-8 rounded-full shadow-2xs shrink-0"
                />
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    Instalar Ponto da EMDRA
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Acesso rápido direto da tela inicial
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              // Guia para iOS Safari
              <div className="space-y-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                <p className="font-medium text-neutral-800 dark:text-neutral-200">
                  No iPhone / iPad (Safari):
                </p>
                <ol className="space-y-2 list-decimal list-inside pl-1 text-[12px] leading-relaxed">
                  <li>
                    Toque no botão de <strong>Compartilhar</strong> (
                    <Share2 className="w-3.5 h-3.5 inline text-[#165131] dark:text-[#88b056]" />) na
                    barra inferior do Safari.
                  </li>
                  <li>
                    Role para cima e toque em <strong>"Adicionar à Tela de Início"</strong> (
                    <PlusSquare className="w-3.5 h-3.5 inline text-[#165131] dark:text-[#88b056]" />).
                  </li>
                  <li>
                    Confirme tocando em <strong>Adicionar</strong> no canto superior direito.
                  </li>
                </ol>
              </div>
            ) : (
              // Guia para Android / Chrome / Computador
              <div className="space-y-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                <p className="font-medium text-neutral-800 dark:text-neutral-200">
                  No Android / Chrome ou Computador:
                </p>
                <ol className="space-y-2 list-decimal list-inside pl-1 text-[12px] leading-relaxed">
                  <li>
                    Toque no menu de <strong>três pontos (⋮)</strong> no canto do navegador.
                  </li>
                  <li>
                    Selecione <strong>"Instalar aplicativo"</strong> ou{" "}
                    <strong>"Adicionar à tela inicial"</strong>.
                  </li>
                  <li>
                    Confirme a instalação. O ícone oficial comemorativo da EMDRA aparecerá entre seus aplicativos!
                  </li>
                </ol>
              </div>
            )}

            <div className="pt-2">
              <button
                id="btn-fechar-guia-pwa"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition-colors cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
