import React, { useState, useEffect, useCallback } from "react";
import { AppState, EventoEscolar, Funcionario, Registro, AuthSession } from "./types";
import { loadState, saveState, getInitialState, apagarDadosAteAgosto, loadStateCloud, saveStateCloud, subscribeToStateCloud, mergeAppState } from "./utils/storage";
import { calcularEstatisticasGerais } from "./utils/calculations";
import { sincronizarEventoComBancoDeHoras } from "./utils/sabadosCalculations";
import { calcularAusentesDoDia } from "./utils/ausenciasDoDiaCalculations";
import { Header, CloudSyncStatus } from "./components/Header";
import { TabsNav, TabType } from "./components/TabsNav";
import { TabRegistrar } from "./components/TabRegistrar";
import { TabEquipe } from "./components/TabEquipe";
import { TabTurnos } from "./components/TabTurnos";
import { TabPainel } from "./components/TabPainel";
import { TabRelatorios } from "./components/TabRelatorios";
import { TabPerguntar } from "./components/TabPerguntar";
import { TabConfig } from "./components/TabConfig";
import { LoginScreen } from "./components/LoginScreen";
import { UpdateNotificationAlert } from "./components/UpdateNotificationAlert";
import { ToastContainer, ToastMessage } from "./components/Toast";
import { ConfirmModal } from "./components/ConfirmModal";
import { useAppUpdate } from "./utils/useAppUpdate";
import { 
  getStoredAuthSession, 
  logoutAdmin, 
  computeSha256, 
  onAuthStateListener, 
  isGmailAddress,
  ADMIN_EMAIL,
  ADMIN_NAME 
} from "./lib/auth";

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => getStoredAuthSession());
  const [state, setState] = useState<AppState>(() => loadState());
  const [isCloudLoading, setIsCloudLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("syncing");
  const [activeTab, setActiveTab] = useState<TabType>("registrar");
  const [servidorSelecionadoRelatorioId, setServidorSelecionadoRelatorioId] = useState<string | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sistema de Detecção e Alerta de Novas Atualizações
  const appUpdate = useAppUpdate();
  const [simulatedUpdate, setSimulatedUpdate] = useState<boolean>(false);

  const effectiveUpdateAvailable = appUpdate.updateAvailable || simulatedUpdate;

  const handleTriggerTestUpdate = () => {
    setSimulatedUpdate(true);
    showToast("info", "Alerta flutuante de atualização ativado para teste na interface!");
  };

  const handleDismissUpdate = () => {
    appUpdate.dismissAlert();
    setSimulatedUpdate(false);
  };

  // Tema Escuro / Claro
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("banco_horas_emdra_theme");
      if (savedTheme) return savedTheme === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("banco_horas_emdra_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("banco_horas_emdra_theme", "light");
    }
  }, [isDarkMode]);

  // Sincronização Inicial e Fusão Inteligente com o Cloud (Firestore)
  const performSync = useCallback(async () => {
    setSyncStatus("syncing");
    try {
      const currentLocal = loadState();
      const cloudState = await loadStateCloud();

      if (cloudState && Array.isArray(cloudState.funcionarios) && cloudState.funcionarios.length > 0) {
        // Fusão inteligente não-destrutiva entre dados locais e nuvem
        const { merged, hasLocalUnsynced } = mergeAppState(currentLocal, cloudState);
        setState(merged);
        saveState(merged);

        if (hasLocalUnsynced) {
          // Se havia registros ou alterações feitas no dispositivo que ainda não estavam na nuvem, sobe agora
          await saveStateCloud(merged);
        }
        setSyncStatus("synced");
      } else {
        // Se a nuvem ainda não tem o estado global, sobe o estado local
        await saveStateCloud(currentLocal);
        setSyncStatus("synced");
      }
    } catch (err) {
      console.warn("Aviso na sincronização em nuvem (mantendo cache local):", err);
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      setIsCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    performSync();
  }, [performSync]);

  // Escutar mudanças em tempo real de outros dispositivos no Firestore
  useEffect(() => {
    const unsubscribe = subscribeToStateCloud((remoteState) => {
      if (remoteState && Array.isArray(remoteState.funcionarios) && remoteState.funcionarios.length > 0) {
        setState((currentLocal) => {
          const { merged, hasLocalUnsynced } = mergeAppState(currentLocal, remoteState);
          saveState(merged);
          if (hasLocalUnsynced) {
            saveStateCloud(merged).catch(console.warn);
          }
          return merged;
        });
        setSyncStatus("synced");
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincronizar estado de autenticação com o Firebase Auth (somente contas @gmail.com)
  useEffect(() => {
    const unsubscribe = onAuthStateListener((user) => {
      if (user) {
        const email = (user.email || "").trim().toLowerCase();
        if (isGmailAddress(email)) {
          const isMarcioAdmin = email === ADMIN_EMAIL.toLowerCase();
          setAuthSession((prev) => {
            if (prev?.tipo === "google" && prev.autenticado && prev.email.toLowerCase() === email) return prev;
            return {
              autenticado: true,
              tipo: "google",
              email: user.email || email,
              nome: user.displayName || (isMarcioAdmin ? ADMIN_NAME : email.split("@")[0]),
              fotoUrl: user.photoURL || null,
              autenticadoEm: new Date().toISOString(),
            };
          });
        } else {
          // Desconecta se não pertencer ao domínio Gmail
          logoutAdmin().then(() => setAuthSession(null));
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const handleToggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  // Autenticação Handlers
  const handleLoginSuccess = useCallback((session: AuthSession) => {
    setAuthSession(session);
    showToast("sucesso", `Bem-vindo, ${session.nome || "Gestor"}! Acesso autorizado via Gmail.`);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutAdmin();
    setAuthSession(null);
    showToast("info", "Sessão encerrada com sucesso. O sistema foi bloqueado.");
  }, []);

  const handleUpdateMasterPassword = useCallback(async (novaSenha: string): Promise<boolean> => {
    const hash = await computeSha256(novaSenha);
    const newState: AppState = {
      ...state,
      meta: {
        ...state.meta,
        masterPasswordHash: hash,
      },
    };
    return await persistAndSyncState(newState, {
      type: "sucesso",
      text: "Senha Master da Direção atualizada e sincronizada com a nuvem!",
    });
  }, [state]);

  // Sistema de Notificações Toast
  const showToast = useCallback(
    (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, tipo, mensagem }]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Modal de Confirmação (Exclusão Forte)
  const [modalForteAberto, setModalForteAberto] = useState<boolean>(false);
  const [funcParaExclusaoForte, setFuncParaExclusaoForte] = useState<Funcionario | null>(null);
  const [contagemRegistrosForte, setContagemRegistrosForte] = useState<number>(0);

  /**
   * Helper unificado de persistência:
   * 1. Atualiza imediatamente o estado React (zero latência visual)
   * 2. Persiste imediatamente no localStorage (à prova de recarregamentos e quedas)
   * 3. Sincroniza em nuvem no Firestore (em tempo real entre dispositivos)
   * 4. Não desfaz o progresso do usuário caso ocorra lentidão na conexão
   */
  const persistAndSyncState = async (
    newState: AppState,
    successToastMessage?: { type: "sucesso" | "info"; text: string }
  ): Promise<boolean> => {
    // 1. Persistência local imediata (optimistic UI)
    setState(newState);
    saveState(newState);

    if (successToastMessage) {
      showToast(successToastMessage.type, successToastMessage.text);
    }

    // 2. Sincronização nas nuvens (Firestore)
    setSyncStatus("syncing");
    try {
      await saveStateCloud(newState);
      setSyncStatus("synced");
      return true;
    } catch (err: any) {
      console.warn("Aviso na sincronização em nuvem:", err);
      setSyncStatus(navigator.onLine ? "error" : "offline");
      showToast("alerta", "Salvo localmente no dispositivo! Sincronização em nuvem em segundo plano.");
      return true;
    }
  };

  // 1. Salvar registros e novos funcionários (atômico)
  const handleSalvarRegistros = async (
    novosRegistros: Registro[],
    novosFuncionarios: Funcionario[]
  ): Promise<boolean> => {
    try {
      const updatedFuncionarios = [...state.funcionarios];
      novosFuncionarios.forEach((nf) => {
        if (!updatedFuncionarios.some((f) => f.id === nf.id)) {
          updatedFuncionarios.push(nf);
        }
      });

      const updatedRegistros = [...state.registros, ...novosRegistros];

      const newState: AppState = {
        ...state,
        funcionarios: updatedFuncionarios,
        registros: updatedRegistros,
      };

      return await persistAndSyncState(newState);
    } catch (err: any) {
      console.error("Erro ao preparar registros:", err);
      showToast("erro", "Erro ao preparar registros para salvar.");
      return false;
    }
  };

  // 2. Exclusão individual de registro (Soft delete com excluidoEm)
  const handleExcluirRegistro = async (registroId: string): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const updatedRegistros = state.registros.map((r) =>
        r.id === registroId ? { ...r, excluidoEm: now } : r
      );

      const newState: AppState = {
        ...state,
        registros: updatedRegistros,
      };

      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Registro cancelado e removido do cálculo com sucesso.",
      });
    } catch (err: any) {
      console.error("Erro ao excluir registro:", err);
      showToast("erro", "Não foi possível remover o registro.");
      return false;
    }
  };

  // 2.0.1. Exclusão em lote de registros (ex.: período completo de atestado ou múltiplos dias)
  const handleExcluirRegistrosEmLote = async (registroIds: string[]): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const idsSet = new Set(registroIds);
      const updatedRegistros = state.registros.map((r) =>
        idsSet.has(r.id) ? { ...r, excluidoEm: now } : r
      );

      const newState: AppState = {
        ...state,
        registros: updatedRegistros,
      };

      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: `${registroIds.length} lançamento(s) cancelado(s) e removido(s) do banco de horas com sucesso!`,
      });
    } catch (err: any) {
      console.error("Erro ao excluir registros em lote:", err);
      showToast("erro", "Não foi possível remover os registros.");
      return false;
    }
  };

  // 2.0. Editar registro existente (atualização e recálculo em tempo real)
  const handleEditarRegistro = async (registroAtualizado: Registro): Promise<boolean> => {
    try {
      const updatedRegistros = state.registros.map((r) =>
        r.id === registroAtualizado.id ? registroAtualizado : r
      );

      const newState: AppState = {
        ...state,
        registros: updatedRegistros,
      };

      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Registro atualizado com sucesso e cálculos recalculados!",
      });
    } catch (err: any) {
      console.error("Erro ao editar registro:", err);
      showToast("erro", "Não foi possível salvar a alteração do registro.");
      return false;
    }
  };

  // 2.1. Atualizar Substituto em um ou vários registros
  const handleAtualizarSubstitutoEmLote = async (
    registroIds: string[],
    substituto: string
  ): Promise<boolean> => {
    try {
      const idsSet = new Set(registroIds);
      const updatedRegistros = state.registros.map((r) =>
        idsSet.has(r.id) ? { ...r, substituto: substituto.trim() || null } : r
      );
      const newState: AppState = {
        ...state,
        registros: updatedRegistros,
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: substituto.trim()
          ? `Substituto "${substituto}" atribuído com sucesso!`
          : "Substituto removido com sucesso.",
      });
    } catch (err: any) {
      console.error("Erro ao atualizar substituto em lote:", err);
      showToast("erro", "Não foi possível salvar o substituto.");
      return false;
    }
  };

  // 3. Solicitação de Exclusão Forte (destrutiva com confirmação)
  const handleRequestExclusaoForte = (funcionario: Funcionario, totalRegistros: number) => {
    setFuncParaExclusaoForte(funcionario);
    setContagemRegistrosForte(totalRegistros);
    setModalForteAberto(true);
  };

  // Confirmação da Exclusão Forte
  const handleConfirmarExclusaoForte = async () => {
    if (!funcParaExclusaoForte) return;

    try {
      const funcId = funcParaExclusaoForte.id;
      const nome = funcParaExclusaoForte.nome;
      // Remove permanentemente o funcionário e todos os registros associados
      const updatedFuncionarios = state.funcionarios.filter((f) => f.id !== funcId);
      const updatedRegistros = state.registros.filter((r) => r.funcionarioId !== funcId);

      const newState: AppState = {
        ...state,
        funcionarios: updatedFuncionarios,
        registros: updatedRegistros,
      };

      setModalForteAberto(false);
      setFuncParaExclusaoForte(null);

      await persistAndSyncState(newState, {
        type: "sucesso",
        text: `Servidor ${nome} e seus registros foram apagados permanentemente.`,
      });
    } catch (err) {
      console.error("Erro na exclusão forte:", err);
      showToast("erro", "Erro ao executar exclusão forte.");
    }
  };

  // Alternativa na modal de exclusão: apenas marcar como inativo
  const handleMarcarInativoAlternativa = async () => {
    if (!funcParaExclusaoForte) return;
    await handleAlternarAtivo(funcParaExclusaoForte.id);
    setModalForteAberto(false);
    setFuncParaExclusaoForte(null);
  };

  // 4. Alternar status Ativo / Inativo
  const handleAlternarAtivo = async (id: string): Promise<boolean> => {
    try {
      const updatedFuncionarios = state.funcionarios.map((f) =>
        f.id === id ? { ...f, ativo: !f.ativo } : f
      );
      const newState: AppState = {
        ...state,
        funcionarios: updatedFuncionarios,
      };

      const target = updatedFuncionarios.find((f) => f.id === id);
      const msg = target?.ativo
        ? `Servidor ${target.nome} reativado com sucesso!`
        : `Servidor ${target?.nome} marcado como inativo. O histórico permanece preservado.`;

      return await persistAndSyncState(newState, {
        type: "info",
        text: msg,
      });
    } catch (err) {
      console.error("Erro ao alterar status:", err);
      showToast("erro", "Erro ao atualizar status do servidor.");
      return false;
    }
  };

  // 5. Exclusão de Funcionário (apagar da escola permanentemente ou remover histórico)
  const handleExcluirFuncionario = async (
    id: string,
    apagarHistorico: boolean = true
  ): Promise<boolean> => {
    try {
      const target = state.funcionarios.find((f) => f.id === id);
      const nome = target?.nome || "Servidor";
      const updatedFuncionarios = state.funcionarios.filter((f) => f.id !== id);
      const updatedRegistros = apagarHistorico
        ? state.registros.filter((r) => r.funcionarioId !== id)
        : state.registros;

      const newState: AppState = {
        ...state,
        funcionarios: updatedFuncionarios,
        registros: updatedRegistros,
      };

      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: `Professor(a) ${nome} removido(a) com sucesso da escola!`,
      });
    } catch (err) {
      console.error("Erro ao excluir funcionário:", err);
      showToast("erro", "Erro ao excluir servidor da escola.");
      return false;
    }
  };

  // 5b. Exclusão Leve (permitida APENAS se NÃO houver registros)
  const handleExclusaoLeve = async (id: string): Promise<boolean> => {
    const hasRegistros = state.registros.some((r) => r.funcionarioId === id);
    if (hasRegistros) {
      showToast(
        "alerta",
        "Exclusão leve não permitida: este servidor possui registros. Utilize a ficha da aba Equipe se desejar exclusão destrutiva."
      );
      return false;
    }

    try {
      const updatedFuncionarios = state.funcionarios.filter((f) => f.id !== id);
      const newState: AppState = {
        ...state,
        funcionarios: updatedFuncionarios,
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Servidor sem histórico excluído com sucesso.",
      });
    } catch (err) {
      console.error("Erro na exclusão leve:", err);
      showToast("erro", "Erro ao excluir servidor.");
      return false;
    }
  };

  // 6. Atualizar Jornada Padrão
  const handleUpdateJornadaPadrao = async (minutos: number): Promise<boolean> => {
    try {
      const newState: AppState = {
        ...state,
        meta: {
          ...state.meta,
          jornadaPadraoMin: minutos,
        },
      };
      return await persistAndSyncState(newState);
    } catch (err) {
      console.error("Erro ao atualizar jornada padrão:", err);
      return false;
    }
  };

  // 7. Adicionar novo funcionário pelo Config
  const handleAdicionarFuncionario = async (
    novo: Omit<Funcionario, "id" | "criadoEm">
  ): Promise<boolean> => {
    try {
      const newF: Funcionario = {
        ...novo,
        id: `func-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        criadoEm: new Date().toISOString(),
      };
      const newState: AppState = {
        ...state,
        funcionarios: [...state.funcionarios, newF],
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: `Servidor ${newF.nome} adicionado com sucesso!`,
      });
    } catch (err) {
      console.error("Erro ao adicionar funcionário:", err);
      showToast("erro", "Erro ao salvar servidor.");
      return false;
    }
  };

  // 8. Editar funcionário existente
  const handleEditarFuncionario = async (
    id: string,
    updates: Partial<Funcionario>
  ): Promise<boolean> => {
    try {
      const updated = state.funcionarios.map((f) => (f.id === id ? { ...f, ...updates } : f));
      const newState: AppState = {
        ...state,
        funcionarios: updated,
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Dados do servidor atualizados com sucesso!",
      });
    } catch (err) {
      console.error("Erro ao editar funcionário:", err);
      showToast("erro", "Erro ao salvar dados do servidor.");
      return false;
    }
  };

  // 9. Importar Backup JSON
  const handleImportarBackup = async (novoEstado: AppState): Promise<boolean> => {
    try {
      return await persistAndSyncState(novoEstado, {
        type: "sucesso",
        text: "Backup restaurado com sucesso!",
      });
    } catch (err) {
      console.error("Erro ao restaurar backup:", err);
      showToast("erro", "Erro ao restaurar backup.");
      return false;
    }
  };

  // 10. Restaurar equipe de exemplo
  const handleRestaurarExemplo = () => {
    if (
      confirm(
        "Deseja redefinir para a equipe padrão de demonstração da EMDRA? Todos os registros atuais serão substituídos pelo modelo inicial."
      )
    ) {
      const initial = getInitialState();
      persistAndSyncState(initial, {
        type: "sucesso",
        text: "Dados restaurados com a equipe modelo da EMDRA.",
      });
    }
  };

  // 10.1. Limpar dados históricos até o mês de agosto de 2026
  const handleApagarDadosAteAgosto = () => {
    if (
      confirm(
        "Tem certeza que deseja apagar todos os registros e ocorrências até o mês de agosto de 2026? Serão mantidos apenas os dados a partir de setembro/2026."
      )
    ) {
      const { novoEstado, registrosRemovidos } = apagarDadosAteAgosto(state);
      persistAndSyncState(novoEstado, {
        type: "sucesso",
        text: `Dados até agosto/2026 apagados com sucesso! ${registrosRemovidos} registro(s) expurgado(s).`,
      });
    }
  };

  // 11. Salvar ou Atualizar Sábado Letivo / Evento Escolar
  const handleSalvarEvento = async (evento: EventoEscolar): Promise<boolean> => {
    try {
      const eventosAtuais = state.eventosEscolares || [];
      const existeIndex = eventosAtuais.findIndex((e) => e.id === evento.id);
      let novosEventos: EventoEscolar[];

      if (existeIndex >= 0) {
        novosEventos = eventosAtuais.map((e) => (e.id === evento.id ? evento : e));
      } else {
        novosEventos = [...eventosAtuais, evento].sort((a, b) => a.data.localeCompare(b.data));
      }

      const newState: AppState = {
        ...state,
        eventosEscolares: novosEventos,
      };

      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Evento escolar salvo com sucesso!",
      });
    } catch (err) {
      console.error("Erro ao salvar evento:", err);
      showToast("erro", "Erro ao salvar evento.");
      return false;
    }
  };

  // 12. Excluir Sábado Letivo / Evento Escolar
  const handleExcluirEvento = async (eventoId: string): Promise<boolean> => {
    try {
      const eventosAtuais = state.eventosEscolares || [];
      const novosEventos = eventosAtuais.filter((e) => e.id !== eventoId);
      const newState: AppState = {
        ...state,
        eventosEscolares: novosEventos,
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: "Evento escolar removido com sucesso.",
      });
    } catch (err) {
      console.error("Erro ao excluir evento:", err);
      showToast("erro", "Erro ao excluir evento.");
      return false;
    }
  };

  // 13. Sincronizar Sábado Letivo com o Banco de Horas da Escola
  const handleSincronizarBancoHoras = async (evento: EventoEscolar): Promise<boolean> => {
    try {
      const { novosRegistros, alteradosCount } = sincronizarEventoComBancoDeHoras(
        evento,
        state.registros,
        state.funcionarios
      );

      if (alteradosCount === 0) {
        showToast("info", "Os registros deste evento já estavam previamente sincronizados com o banco de horas.");
        return true;
      }

      const newState: AppState = {
        ...state,
        registros: [...state.registros, ...novosRegistros],
      };
      return await persistAndSyncState(newState, {
        type: "sucesso",
        text: `${alteradosCount} lançamentos de presença/falta gerados e creditados no Banco de Horas!`,
      });
    } catch (err) {
      console.error("Erro ao sincronizar com banco de horas:", err);
      showToast("erro", "Erro ao sincronizar com banco de horas.");
      return false;
    }
  };

  // Métricas para o cabeçalho e badge da aba Painel
  const statsGerais = calcularEstatisticasGerais(state);
  const ausenciasHoje = calcularAusentesDoDia(state);

  // Bloqueio de Acesso: Se não estiver autenticado via Gmail (@gmail.com), exibe a tela de login exclusiva
  if (!authSession || !authSession.autenticado) {
    return (
      <div id="app-auth-gate" className="min-h-screen bg-[#f8f9f6] dark:bg-[#121411]">
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          isDarkMode={isDarkMode}
        />
        <UpdateNotificationAlert
          updateAvailable={effectiveUpdateAvailable}
          isDismissed={appUpdate.alertDismissed && !simulatedUpdate}
          onApplyUpdate={appUpdate.applyUpdate}
          onDismiss={handleDismissUpdate}
          newVersionInfo={appUpdate.newVersionInfo}
          currentVersion={appUpdate.currentVersion}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div
      id="app-root"
      className="min-h-screen bg-[#f8f9f6] dark:bg-[#161814] text-[#242921] dark:text-[#eaece8] font-sans antialiased transition-colors flex flex-col"
    >
      {/* Cabeçalho */}
      <Header
        totalFuncionariosAtivos={statsGerais.totalFuncionariosAtivos}
        saldoLiquidoEscola={statsGerais.saldoLiquidoEscola}
        totalAusentesHoje={ausenciasHoje.totalAusentes}
        onClickAusentesHoje={() => setActiveTab("painel")}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
        syncStatus={syncStatus}
        onForceSync={performSync}
        authSession={authSession}
        onLogout={handleLogout}
        updateAvailable={effectiveUpdateAvailable}
        onTriggerUpdate={() => {
          setSimulatedUpdate(true);
          appUpdate.applyUpdate();
        }}
      />

      {/* Conteúdo Principal (Mobile-First, max-w-[640px] centralizado no mobile, full width no PC) */}
      <main id="main-content" className="flex-1 w-full max-w-[640px] lg:max-w-none lg:px-10 mx-auto px-3 sm:px-4 py-3 sm:py-4 pb-24 sm:pb-28">
        {activeTab === "registrar" && (
          <TabRegistrar
            state={state}
            onSalvarRegistros={handleSalvarRegistros}
            onExcluirRegistro={handleExcluirRegistro}
            onExcluirRegistrosEmLote={handleExcluirRegistrosEmLote}
            onShowToast={showToast}
          />
        )}

        {activeTab === "equipe" && (
          <TabEquipe
            state={state}
            onSalvarRegistros={handleSalvarRegistros}
            onExcluirRegistro={handleExcluirRegistro}
            onExcluirRegistrosEmLote={handleExcluirRegistrosEmLote}
            onEditarRegistro={handleEditarRegistro}
            onRequestExclusaoForte={handleRequestExclusaoForte}
            onAlternarAtivo={handleAlternarAtivo}
            onShowToast={showToast}
            onNavegarParaRelatorios={(funcId) => {
              setServidorSelecionadoRelatorioId(funcId);
              setActiveTab("relatorios");
            }}
          />
        )}

        {activeTab === "turnos" && (
          <TabTurnos
            state={state}
            onEditarFuncionario={handleEditarFuncionario}
            onExcluirFuncionario={handleExcluirFuncionario}
            onAlternarAtivo={handleAlternarAtivo}
            onShowToast={showToast}
            onNavigateToEquipe={(funcId) => {
              setActiveTab("equipe");
            }}
          />
        )}

        {activeTab === "painel" && (
          <TabPainel
            state={state}
            onShowToast={showToast}
            onSalvarEvento={handleSalvarEvento}
            onExcluirEvento={handleExcluirEvento}
            onSincronizarBancoHoras={handleSincronizarBancoHoras}
            onNavegarParaRegistro={(dataInicial) => {
              setActiveTab("registrar");
            }}
            onSelecionarServidor={() => setActiveTab("equipe")}
            onSalvarRegistros={handleSalvarRegistros}
            onAtualizarSubstituto={handleAtualizarSubstitutoEmLote}
            onExcluirRegistro={handleExcluirRegistro}
            onExcluirRegistrosEmLote={handleExcluirRegistrosEmLote}
          />
        )}

        {activeTab === "relatorios" && (
          <TabRelatorios
            state={state}
            onShowToast={showToast}
            onExcluirRegistro={handleExcluirRegistro}
            onExcluirRegistrosEmLote={handleExcluirRegistrosEmLote}
            servidorInicialId={servidorSelecionadoRelatorioId}
          />
        )}

        {activeTab === "perguntar" && <TabPerguntar state={state} onShowToast={showToast} />}

        {activeTab === "config" && (
          <TabConfig
            state={state}
            onUpdateJornadaPadrao={handleUpdateJornadaPadrao}
            onAdicionarFuncionario={handleAdicionarFuncionario}
            onEditarFuncionario={handleEditarFuncionario}
            onAlternarAtivo={handleAlternarAtivo}
            onExclusaoLeve={handleExclusaoLeve}
            onImportarBackup={handleImportarBackup}
            onRestaurarExemplo={handleRestaurarExemplo}
            onApagarDadosAteAgosto={handleApagarDadosAteAgosto}
            onShowToast={showToast}
            syncStatus={syncStatus}
            onForceSync={performSync}
            authSession={authSession}
            onLogout={handleLogout}
            onUpdateMasterPassword={handleUpdateMasterPassword}
            currentVersion={appUpdate.currentVersion}
            buildDate={appUpdate.buildDate}
            updateAvailable={effectiveUpdateAvailable}
            isCheckingUpdate={appUpdate.isChecking}
            onCheckForUpdates={appUpdate.checkForUpdates}
            onApplyUpdate={appUpdate.applyUpdate}
            onTriggerTestUpdate={handleTriggerTestUpdate}
          />
        )}
      </main>

      {/* Alerta Flutuante de Novas Atualizações do Sistema */}
      <UpdateNotificationAlert
        updateAvailable={effectiveUpdateAvailable}
        isDismissed={appUpdate.alertDismissed && !simulatedUpdate}
        onApplyUpdate={appUpdate.applyUpdate}
        onDismiss={handleDismissUpdate}
        newVersionInfo={appUpdate.newVersionInfo}
        currentVersion={appUpdate.currentVersion}
      />

      {/* Navegação por Abas Fixas no Rodapé */}
      <TabsNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        alertaCount={statsGerais.quantosEmAlerta}
      />

      {/* Container de Toasts de Notificação */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Modal de Confirmação para Exclusão Forte (Destrutiva) */}
      <ConfirmModal
        isOpen={modalForteAberto}
        tipo="exclusao_forte"
        titulo="Confirmar Exclusão Forte de Servidor"
        mensagem={`Você solicitou a exclusão permanente de "${funcParaExclusaoForte?.nome}".`}
        contagemRegistros={contagemRegistrosForte}
        textoConfirmar="Apagar Servidor e Histórico"
        textoCancelar="Cancelar"
        onConfirmar={handleConfirmarExclusaoForte}
        onCancelar={() => {
          setModalForteAberto(false);
          setFuncParaExclusaoForte(null);
        }}
        onMarcarInativoAlternativa={handleMarcarInativoAlternativa}
      />
    </div>
  );
}
