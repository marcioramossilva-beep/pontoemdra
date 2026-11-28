import React, { useState, useEffect } from "react";
import { Wifi, WifiOff, Sun, Moon, Users, Cloud, CloudOff, RefreshCw, ShieldCheck, LogOut, Sparkles } from "lucide-react";
import { formatMinutes } from "../utils/dateUtils";
import { PWAInstallButton } from "./PWAInstallButton";
import { AuthSession } from "../types";

export type CloudSyncStatus = "synced" | "syncing" | "offline" | "error";

interface HeaderProps {
  totalFuncionariosAtivos: number;
  saldoLiquidoEscola: number;
  totalAusentesHoje?: number;
  onClickAusentesHoje?: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  syncStatus?: CloudSyncStatus;
  onForceSync?: () => void;
  authSession?: AuthSession | null;
  onLogout?: () => void;
  updateAvailable?: boolean;
  onTriggerUpdate?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  totalFuncionariosAtivos,
  saldoLiquidoEscola,
  totalAusentesHoje,
  onClickAusentesHoje,
  isDarkMode,
  onToggleDarkMode,
  syncStatus = "synced",
  onForceSync,
  authSession,
  onLogout,
  updateAvailable = false,
  onTriggerUpdate,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <header
      id="app-header"
      className="sticky top-0 z-30 w-full bg-[#f8f9f6]/95 dark:bg-[#161814]/95 backdrop-blur-md border-b border-[#e2e6dd] dark:border-[#333a2d] transition-colors"
    >
      <div className="max-w-[640px] lg:max-w-none lg:px-10 mx-auto px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Logo Oficial Comemorativo EMDRA 40 Anos */}
          <div className="relative group shrink-0">
            <img
              id="header-emdra-logo"
              src="/emdra-logo.svg"
              alt="Logo EMDRA 40 Anos (1986-2026)"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover shadow-sm ring-2 ring-[#276742]/30 dark:ring-[#489b67]/40 transition-transform group-hover:scale-105"
            />
            <span
              title="Comemoração 40 Anos EMDRA (1986 - 2026)"
              className="absolute -bottom-1 -right-1 px-1 py-0.2 text-[8px] font-black bg-[#165131] text-white rounded-full border border-white dark:border-[#161814] shadow-2xs uppercase tracking-tighter"
            >
              40a
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold font-serif tracking-tight text-[#242921] dark:text-[#eaece8] leading-tight truncate">
                Ponto da EMDRA
              </h1>
              {isOnline ? (
                <span
                  title="Conectado à internet"
                  className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 shrink-0"
                >
                  <Wifi className="w-2.5 h-2.5" />
                  Online
                </span>
              ) : (
                <span
                  title="Modo 100% Offline (dados no navegador)"
                  className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0"
                >
                  <WifiOff className="w-2.5 h-2.5" />
                  Offline
                </span>
              )}

              {/* Status da Nuvem Firestore */}
              {syncStatus === "syncing" && (
                <span
                  title="Sincronizando dados com o banco nas nuvens..."
                  className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 shrink-0 animate-pulse"
                >
                  <RefreshCw className="w-2.5 h-2.5 animate-spin text-blue-600 dark:text-blue-400" />
                  Salvando na Nuvem
                </span>
              )}
              {syncStatus === "synced" && (
                <span
                  title="Banco de dados nas nuvens (Firestore) 100% sincronizado"
                  className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-[#eaf6ea] dark:bg-[#19311e] text-[#1d6e2e] dark:text-[#7ad48f] shrink-0 border border-[#c4e4c4] dark:border-[#2b4f31]"
                >
                  <Cloud className="w-2.5 h-2.5" />
                  Nuvem OK
                </span>
              )}
              {(syncStatus === "error" || syncStatus === "offline") && (
                <button
                  type="button"
                  onClick={onForceSync}
                  title="Dados gravados localmente no dispositivo. Clique para forçar o envio para a nuvem."
                  className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0 hover:bg-amber-200 dark:hover:bg-amber-900/80 cursor-pointer transition-colors"
                >
                  <CloudOff className="w-2.5 h-2.5" />
                  Salvo Local (Reconectar)
                </button>
              )}
            </div>
            <p className="text-[10px] sm:text-xs text-[#646d5f] dark:text-[#9aa494] truncate">
              Escola Municipal Deputado Renato Azeredo • 1986–2026
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Alerta de Atualização Pronta no Header */}
          {updateAvailable && (
            <button
              type="button"
              id="header-btn-atualizacao"
              onClick={onTriggerUpdate}
              title="Nova versão do Ponto da EMDRA disponível! Clique para ver e aplicar."
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#a3e635] hover:bg-[#bef264] text-[#133c24] text-[11px] font-bold shadow-sm transition-all animate-pulse cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Atualizar App</span>
            </button>
          )}

          {/* Botão PWA para Salvar como Aplicativo */}
          <PWAInstallButton variant="header" />

          {/* Badge Indicador de Ausências de Hoje */}
          {totalAusentesHoje !== undefined && (
            <button
              type="button"
              id="header-ausentes-hoje-badge"
              onClick={onClickAusentesHoje}
              title={`Hoje: ${totalAusentesHoje} professor(es) ausente(s). Clique para ver a relação nominal.`}
              className={`flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border text-[11px] sm:text-xs font-semibold cursor-pointer transition-all hover:scale-102 ${
                totalAusentesHoje > 0
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                  : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Hoje:</span>
              <span className="font-bold font-mono">
                {totalAusentesHoje === 0 ? "100%" : `${totalAusentesHoje} aus.`}
              </span>
            </button>
          )}

          {/* Badge Saldo Geral Adaptativo */}
          <div
            id="header-saldo-badge"
            className={`flex flex-col items-end px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border text-right font-mono text-[11px] sm:text-xs ${
              saldoLiquidoEscola >= 0
                ? "bg-[#eaf6ea] dark:bg-[#19311e] border-[#c4e4c4] dark:border-[#2b4f31] text-[#1d6e2e] dark:text-[#7ad48f]"
                : "bg-[#fdeee9] dark:bg-[#381c16] border-[#f7cbbe] dark:border-[#5b2a1f] text-[#b83d1c] dark:text-[#f0896e]"
            }`}
          >
            <span className="text-[8px] sm:text-[9px] uppercase tracking-wider font-sans font-medium text-neutral-500 dark:text-neutral-400">
              Saldo
            </span>
            <span className="font-bold whitespace-nowrap">{formatMinutes(saldoLiquidoEscola)}</span>
          </div>

          {/* Toggle Dark Mode */}
          <button
            id="btn-toggle-dark-mode"
            onClick={onToggleDarkMode}
            className="p-1.5 sm:p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
            aria-label="Alternar tema claro/escuro"
            title={isDarkMode ? "Mudar para modo claro" : "Mudar para modo escuro"}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-neutral-600" />}
          </button>

          {/* Usuário Autenticado via Gmail e Botão de Bloqueio/Logout */}
          {authSession && onLogout && (
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-neutral-200 dark:border-neutral-800">
              <div
                title={`Acesso Autenticado via Gmail: ${authSession.nome || "Gestor"} (${authSession.email})`}
                className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-[#1a2f20] border border-emerald-200 dark:border-[#2f5c3a] px-2 py-1 rounded-lg"
              >
                {authSession.fotoUrl ? (
                  <img
                    src={authSession.fotoUrl}
                    alt={authSession.nome || "Avatar"}
                    className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-emerald-500/40"
                  />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span className="truncate max-w-[110px]">
                  {authSession.nome ? authSession.nome.split(" ")[0] : authSession.email.split("@")[0]}
                </span>
                <span className="text-[9px] font-mono px-1 py-0.2 bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 rounded font-normal">
                  Gmail
                </span>
              </div>
              <button
                type="button"
                id="btn-header-logout"
                onClick={onLogout}
                title={`Desconectar (${authSession.email})`}
                className="p-1.5 sm:p-2 rounded-xl text-neutral-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-90 transition-all min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
                aria-label="Bloquear sistema e sair"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
