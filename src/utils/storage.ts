import { AppState, Funcionario, Registro } from "../types";
import { getTodayISO } from "./dateUtils";
import { getPlanilhaAgostoState } from "../data/planilhaAgosto2026";
import { getRegistrosSetembro2026 } from "../data/lancamentosSetembro2026";
import { gerarEventosEscolaresPadrao2026 } from "../data/eventosEscolares2026";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { doc, getDoc, getDocFromCache, setDoc, onSnapshot } from "firebase/firestore";

const STORAGE_KEY = "banco_horas_emdra_state_v4";
const LEGACY_STORAGE_KEY_V3 = "banco_horas_emdra_state_v3";
const LEGACY_STORAGE_KEY_V2 = "banco_horas_emdra_state_v2";
const FIRESTORE_DOC_PATH = "app_state/global";

/**
 * Calcula o tamanho aproximado do estado em bytes para monitoramento.
 */
export function calculateStateSize(state: AppState): number {
  try {
    const stateStr = JSON.stringify(state);
    return new Blob([stateStr]).size;
  } catch (e) {
    return 0;
  }
}

/**
 * Remove rigorosamente qualquer propriedade com valor 'undefined' e substitui por 'null',
 * garantindo compatibilidade absoluta com o Firestore (que rejeita terminantemente qualquer 'undefined').
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) {
    return null as unknown as T;
  }
  try {
    return JSON.parse(
      JSON.stringify(data, (_key, value) => (value === undefined ? null : value))
    );
  } catch (err) {
    console.warn("Aviso ao higienizar para o Firestore:", err);
    return data;
  }
}

/**
 * Salva o estado no Firestore (Nuvens) e mantém o cache local sincronizado.
 */
export async function saveStateCloud(state: AppState): Promise<void> {
  // Higienização profunda garantida: remove todas as chaves undefined e substitui por null
  const cleanState = sanitizeForFirestore(state);

  // Garante a persistência local imediatamente (à prova de falhas offline)
  saveState(cleanState);

  try {
    const docRef = doc(db, FIRESTORE_DOC_PATH);
    
    // Verificação de segurança: Limite de 1MB do Firestore para um único documento
    const sizeInBytes = calculateStateSize(cleanState);
    const ONE_MB = 1024 * 1024;
    
    if (sizeInBytes > ONE_MB * 0.9) {
      console.warn(`Aviso: O tamanho do estado (${(sizeInBytes / ONE_MB).toFixed(2)}MB) está próximo do limite do Firestore (1MB).`);
    }

    await setDoc(docRef, cleanState);
    console.info("Firestore: Estado sincronizado com sucesso nas nuvens.");
  } catch (error: any) {
    console.warn("Aviso ao salvar nas nuvens:", error);
    handleFirestoreError(error, OperationType.WRITE, FIRESTORE_DOC_PATH);
    throw error;
  }
}

/**
 * Carrega o estado do Firestore (Nuvens).
 * Tenta buscar do cache se estiver offline.
 */
export async function loadStateCloud(): Promise<AppState | null> {
  const docRef = doc(db, FIRESTORE_DOC_PATH);
  try {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as AppState;
      if (data && Array.isArray(data.funcionarios) && data.funcionarios.length > 0) {
        const { state: clean } = removerRegistrosCancelados(data);
        saveState(clean);
        return clean;
      }
    }
    return null;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage.includes('client is offline')) {
      try {
        const cachedSnap = await getDocFromCache(docRef);
        if (cachedSnap.exists()) {
          const data = cachedSnap.data() as AppState;
          if (data && Array.isArray(data.funcionarios) && data.funcionarios.length > 0) {
            const { state: clean } = removerRegistrosCancelados(data);
            saveState(clean);
            return clean;
          }
        }
      } catch (cacheErr) {
        console.warn("Firestore: Sem dados no cache local.");
      }
    }
    
    handleFirestoreError(error, OperationType.GET, FIRESTORE_DOC_PATH);
    return null;
  }
}

/**
 * Escuta mudanças em tempo real no Firestore.
 */
export function subscribeToStateCloud(callback: (state: AppState) => void) {
  const docRef = doc(db, FIRESTORE_DOC_PATH);
  return onSnapshot(
    docRef, 
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as AppState;
        if (data && Array.isArray(data.funcionarios) && data.funcionarios.length > 0) {
          const { state: clean } = removerRegistrosCancelados(data);
          saveState(clean);
          callback(clean);
        }
      }
    },
    (error) => {
      console.warn("Aviso no listener do Firestore:", error);
      handleFirestoreError(error, OperationType.GET, FIRESTORE_DOC_PATH);
    }
  );
}

/**
 * Cria o estado inicial pré-carregado com os servidores e ocorrências oficiais
 * da Escola Municipal Deputado Renato Azeredo (EMDRA) a partir de Setembro de 2026,
 * além do calendário oficial de Sábados Letivos e Eventos Escolares de 2026 (Setembro a Dezembro).
 * Os dados anteriores até o mês de agosto foram totalmente expurgados.
 */
export function getInitialState(): AppState {
  const base = getPlanilhaAgostoState();
  return {
    ...base,
    eventosEscolares: gerarEventosEscolaresPadrao2026(base.funcionarios),
  };
}

/**
 * Apaga permanentemente todos os registros e eventos com data até 31/08/2026.
 */
export function apagarDadosAteAgosto(state: AppState): {
  novoEstado: AppState;
  registrosRemovidos: number;
} {
  const atualizados = state.registros.filter((r) => !r.data || r.data >= "2026-09-01");
  const eventosAtualizados = (state.eventosEscolares || []).filter((e) => !e.data || e.data >= "2026-09-01");
  const removidos = state.registros.length - atualizados.length;
  const novoEstado: AppState = {
    ...state,
    registros: atualizados,
    eventosEscolares: eventosAtualizados,
  };
  saveState(novoEstado);
  return { novoEstado, registrosRemovidos: removidos };
}

/**
 * Remove qualquer registro originado do lote de faltas recém-cancelado (IDs iniciados por 'reg-falta-').
 */
export function removerRegistrosCancelados(state: AppState): { state: AppState; removedCount: number } {
  if (!state || !Array.isArray(state.registros)) return { state, removedCount: 0 };
  const filtrados = state.registros.filter((r) => !r.id || !r.id.startsWith("reg-falta-"));
  const removedCount = state.registros.length - filtrados.length;
  if (removedCount === 0) return { state, removedCount: 0 };
  return {
    state: {
      ...state,
      registros: filtrados,
    },
    removedCount,
  };
}

/**
 * Realiza a mesclagem inteligente e não-destrutiva entre o estado local e o estado remoto (Firestore).
 * - Preserva registros locais recém-criados que ainda não subiram para o cloud.
 * - Preserva exclusões (soft-delete por excluidoEm).
 * - Preserva servidores criados localmente.
 * - Expulsa quaisquer registros cancelados para garantir consistência com a nuvem.
 * - Retorna se houve alterações a partir de qualquer lado.
 */
export function mergeAppState(local: AppState, remote: AppState): {
  merged: AppState;
  hasLocalUnsynced: boolean;
  hasRemoteUpdates: boolean;
} {
  let hasLocalUnsynced = false;
  let hasRemoteUpdates = false;
  let removedFromRemoteOrLocal = false;

  // 1. Servidores
  const funcMap = new Map<string, Funcionario>();
  for (const f of remote.funcionarios || []) {
    funcMap.set(f.id, f);
  }
  for (const f of local.funcionarios || []) {
    if (!funcMap.has(f.id)) {
      funcMap.set(f.id, f);
      hasLocalUnsynced = true;
    } else {
      const rf = funcMap.get(f.id)!;
      if (f.ativo !== rf.ativo || f.nome !== rf.nome || f.cargo !== rf.cargo || f.jornadaMin !== rf.jornadaMin) {
        funcMap.set(f.id, f);
        hasLocalUnsynced = true;
      }
    }
  }
  const mergedFuncionarios = Array.from(funcMap.values());

  // 2. Registros (expurgando registros cancelados)
  const regMap = new Map<string, Registro>();
  for (const r of remote.registros || []) {
    if (r.id && r.id.startsWith("reg-falta-")) {
      removedFromRemoteOrLocal = true;
      continue;
    }
    regMap.set(r.id, r);
  }
  for (const r of local.registros || []) {
    if (r.id && r.id.startsWith("reg-falta-")) {
      removedFromRemoteOrLocal = true;
      continue;
    }
    if (!regMap.has(r.id)) {
      regMap.set(r.id, r);
      hasLocalUnsynced = true;
    } else {
      const rr = regMap.get(r.id)!;
      if (r.excluidoEm && !rr.excluidoEm) {
        regMap.set(r.id, { ...rr, excluidoEm: r.excluidoEm });
        hasLocalUnsynced = true;
      } else if (rr.excluidoEm && !r.excluidoEm) {
        hasRemoteUpdates = true;
      }
    }
  }
  for (const rr of remote.registros || []) {
    if (!rr.id?.startsWith("reg-falta-") && !local.registros.some((lr) => lr.id === rr.id)) {
      hasRemoteUpdates = true;
    }
  }
  if (removedFromRemoteOrLocal) {
    hasLocalUnsynced = true;
  }
  const mergedRegistros = Array.from(regMap.values());

  // 3. Eventos Escolares
  const eventMap = new Map<string, any>();
  for (const ev of remote.eventosEscolares || []) {
    eventMap.set(ev.id, ev);
  }
  for (const ev of local.eventosEscolares || []) {
    if (!eventMap.has(ev.id)) {
      eventMap.set(ev.id, ev);
      hasLocalUnsynced = true;
    }
  }
  const mergedEventos = Array.from(eventMap.values());

  const merged: AppState = {
    meta: {
      jornadaPadraoMin: remote.meta?.jornadaPadraoMin || local.meta?.jornadaPadraoMin || 240,
      criadoEm: remote.meta?.criadoEm || local.meta?.criadoEm || new Date().toISOString(),
    },
    funcionarios: mergedFuncionarios,
    registros: mergedRegistros,
    eventosEscolares: mergedEventos,
  };

  const { state: finalMerged, removedCount } = removerRegistrosCancelados(merged);
  if (removedCount > 0) {
    hasLocalUnsynced = true;
  }

  return { merged: finalMerged, hasLocalUnsynced, hasRemoteUpdates };
}

/**
 * Carrega o estado inicial: verifica o cache local (localStorage) para inicialização instantânea
 * e sem atrasos; caso não exista, retorna a base oficial da EMDRA.
 */
export function loadState(): AppState {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        raw = localStorage.getItem(LEGACY_STORAGE_KEY_V3) || localStorage.getItem(LEGACY_STORAGE_KEY_V2);
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.funcionarios) && parsed.funcionarios.length > 0) {
          const { state: clean, removedCount } = removerRegistrosCancelados(parsed);
          if (removedCount > 0) {
            saveState(clean);
          }
          return clean;
        }
      }
    } catch (e) {
      console.warn("Aviso: Falha ao carregar estado do localStorage:", e);
    }
  }
  return removerRegistrosCancelados(getInitialState()).state;
}

/**
 * Salva o estado no localStorage para persistência local instantânea e proteção offline.
 */
export function saveState(state: AppState): void {
  if (typeof window !== "undefined" && window.localStorage) {
    let serialized: string;
    try {
      serialized = JSON.stringify(state);
      console.info(
        `[saveState] Objeto 'state' convertido para string com sucesso (${serialized.length} caracteres). Servidores: ${state?.funcionarios?.length ?? 0}, Registros: ${state?.registros?.length ?? 0}.`
      );
    } catch (serializationError) {
      console.error(
        "[saveState] Erro de serialização: Falha ao converter o objeto 'state' para string antes do envio ao localStorage:",
        serializationError,
        state
      );
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (storageError) {
      console.warn("[saveState] Aviso: Falha ao gravar string no localStorage (ex: cota excedida ou restrição de armazenamento):", storageError);
    }
  }
}

/**
 * Exporta o backup do estado em JSON para download.
 */
export function exportStateJSON(state: AppState): void {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
  const downloadAnchor = document.createElement("a");
  const dateStr = getTodayISO();
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `banco_horas_emdra_backup_${dateStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Importa o backup de um arquivo JSON.
 */
export function importStateJSON(file: File): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed.meta || !Array.isArray(parsed.funcionarios) || !Array.isArray(parsed.registros)) {
          throw new Error("O arquivo JSON selecionado não possui a estrutura válida do Ponto da EMDRA.");
        }
        resolve(parsed);
      } catch (err: any) {
        reject(new Error(err.message || "Erro ao ler arquivo JSON"));
      }
    };
    reader.onerror = () => reject(new Error("Erro ao carregar o arquivo"));
    reader.readAsText(file);
  });
}
