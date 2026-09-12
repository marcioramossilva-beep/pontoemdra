import { useState, useEffect, useCallback } from "react";

export const CURRENT_APP_VERSION = "2.4.0";
export const APP_BUILD_DATE = "11/09/2026";

export interface VersionInfo {
  version: string;
  buildDate: string;
  releaseName?: string;
  highlights?: string[];
}

export function useAppUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [newVersionInfo, setNewVersionInfo] = useState<VersionInfo | null>(null);
  const [alertDismissed, setAlertDismissed] = useState<boolean>(() => {
    if (typeof sessionStorage !== "undefined") {
      return sessionStorage.getItem("emdra_update_alert_dismissed") === "true";
    }
    return false;
  });
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);

  // Monitora o Service Worker
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    let refreshing = false;
    const handleControllerChange = () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    navigator.serviceWorker.ready
      .then((registration) => {
        setSwRegistration(registration);

        // Caso já haja um service worker aguardando para ativar
        if (registration.waiting) {
          setUpdateAvailable(true);
        }

        // Listener para novos workers instalando
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              // Nova versão baixada e pronta para ativação
              setUpdateAvailable(true);
              setAlertDismissed(false);
              if (typeof sessionStorage !== "undefined") {
                sessionStorage.removeItem("emdra_update_alert_dismissed");
              }
            }
          });
        });
      })
      .catch((err) => {
        console.warn("Aviso ao inicializar detector de atualizações:", err);
      });

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  // Função para verificar se há nova versão no servidor ou service worker
  const checkForUpdates = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    let hasUpdate = false;

    try {
      // 1. Tenta atualizar o Service Worker
      if (swRegistration) {
        try {
          await swRegistration.update();
          if (swRegistration.waiting) {
            hasUpdate = true;
          }
        } catch (swErr) {
          console.warn("Aviso ao checar Service Worker:", swErr);
        }
      }

      // 2. Tenta checar o arquivo version.json com cache-busting
      try {
        const timestamp = Date.now();
        const response = await fetch(`/version.json?_t=${timestamp}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });

        if (response.ok) {
          const data: VersionInfo = await response.json();
          if (data && data.version && data.version !== CURRENT_APP_VERSION) {
            hasUpdate = true;
            setNewVersionInfo(data);
          }
        }
      } catch (fetchErr) {
        console.warn("Aviso ao checar arquivo version.json:", fetchErr);
      }

      setLastChecked(new Date());

      if (hasUpdate) {
        setUpdateAvailable(true);
        setAlertDismissed(false);
        if (typeof sessionStorage !== "undefined") {
          sessionStorage.removeItem("emdra_update_alert_dismissed");
        }
      }
    } finally {
      setIsChecking(false);
    }

    return hasUpdate;
  }, [swRegistration]);

  // Checagem periódica (a cada 30 minutos ou quando a janela recupera o foco)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const interval = setInterval(() => {
      if (navigator.onLine) {
        checkForUpdates();
      }
    }, 30 * 60 * 1000);

    const onFocus = () => {
      if (navigator.onLine) {
        checkForUpdates();
      }
    };
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [checkForUpdates]);

  // Aplicar atualização: ativa o novo service worker e recarrega a página
  const applyUpdate = useCallback(() => {
    if (swRegistration && swRegistration.waiting) {
      swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, [swRegistration]);

  // Dispensar alerta temporariamente
  const dismissAlert = useCallback(() => {
    setAlertDismissed(true);
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("emdra_update_alert_dismissed", "true");
    }
  }, []);

  return {
    currentVersion: CURRENT_APP_VERSION,
    buildDate: APP_BUILD_DATE,
    updateAvailable,
    isChecking,
    lastChecked,
    newVersionInfo,
    alertDismissed,
    checkForUpdates,
    applyUpdate,
    dismissAlert,
  };
}
