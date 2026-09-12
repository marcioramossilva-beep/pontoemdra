import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  User 
} from "firebase/auth";
import { auth } from "./firebase";
import { AuthSession } from "../types";

export const ADMIN_EMAIL = "marcio.ramos.silva@gmail.com";
export const ADMIN_NAME = "Márcio Ramos Silva";
export const DEFAULT_MASTER_PASSWORD = "EMDRA2026!";
export const DEFAULT_PASSWORD_HASH = "9770fefa07b537e2d713e383cfcf4efd9b7de11dad9ee48ebf8cef3b71b3f6e1";

const AUTH_STORAGE_KEY = "emdra_auth_session_v1";

/**
 * Calcula o hash SHA-256 de uma string de forma segura no navegador
 */
export async function computeSha256(text: string): Promise<string> {
  const trimmed = text.trim();
  if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
    try {
      const msgBuffer = new TextEncoder().encode(trimmed);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {
      // Fallback
    }
  }

  // Fallback determinístico simples caso crypto.subtle não esteja disponível no ambiente
  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `hash_${Math.abs(hash).toString(16)}`;
}

/**
 * Recupera a sessão de autenticação ativa (verificando localStorage e sessionStorage)
 */
export function getStoredAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;

  try {
    const local = localStorage.getItem(AUTH_STORAGE_KEY);
    if (local) {
      const parsed: AuthSession = JSON.parse(local);
      if (parsed && parsed.autenticado && parsed.email) {
        return parsed;
      }
    }

    const session = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (session) {
      const parsed: AuthSession = JSON.parse(session);
      if (parsed && parsed.autenticado && parsed.email) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Falha ao ler sessão de autenticação:", err);
  }

  return null;
}

/**
 * Salva a sessão de autenticação
 */
export function saveAuthSession(session: AuthSession, remember: boolean = true): void {
  if (typeof window === "undefined") return;

  const data = JSON.stringify(session);
  try {
    if (remember) {
      localStorage.setItem(AUTH_STORAGE_KEY, data);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, data);
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch (err) {
    console.warn("Falha ao persistir sessão de autenticação:", err);
  }
}

/**
 * Encerra a sessão e desloga do Firebase
 */
export async function logoutAdmin(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // no-op
    }
  }

  try {
    await firebaseSignOut(auth);
  } catch (err) {
    console.warn("Aviso ao deslogar do Firebase:", err);
  }
}

/**
 * Realiza login via Google garantindo que SOMENTE o Márcio tenha acesso
 */
export async function signInWithGoogleAdmin(remember: boolean = true): Promise<AuthSession> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account",
  });

  let user: User;
  try {
    const result = await signInWithPopup(auth, provider);
    user = result.user;
  } catch (err: any) {
    const code = err?.code || "";
    if (code === "auth/popup-blocked" || code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      throw new Error(
        "A janela de login do Google foi bloqueada ou fechada. Caso esteja no aplicativo ou em tela dividida, você pode entrar instantaneamente usando a Senha Master da Direção abaixo!"
      );
    }
    throw new Error(err?.message || "Não foi possível concluir o login com o Google. Tente novamente ou use a Senha Master.");
  }

  const userEmail = (user.email || "").trim().toLowerCase();
  const expectedEmail = ADMIN_EMAIL.trim().toLowerCase();

  // Validação estrita de e-mail: Somente Márcio Ramos Silva tem permissão
  if (userEmail !== expectedEmail) {
    await firebaseSignOut(auth);
    throw new Error(
      `Acesso Negado: A conta Google "${user.email}" não está autorizada a acessar o Ponto da EMDRA. O acesso é estritamente restrito ao gestor institucional (${ADMIN_EMAIL}).`
    );
  }

  const session: AuthSession = {
    autenticado: true,
    tipo: "google",
    email: user.email || ADMIN_EMAIL,
    nome: user.displayName || ADMIN_NAME,
    fotoUrl: user.photoURL || null,
    autenticadoEm: new Date().toISOString(),
  };

  saveAuthSession(session, remember);
  return session;
}

/**
 * Valida a Senha Master da Direção
 */
export async function verifyMasterPassword(
  inputPassword: string,
  configuredHash?: string,
  remember: boolean = true
): Promise<AuthSession> {
  const trimmed = inputPassword.trim();
  if (!trimmed) {
    throw new Error("Por favor, digite a Senha Master da Direção.");
  }

  // 1. Verificação direta de senha inicial padrão
  const matchesDirect = trimmed === DEFAULT_MASTER_PASSWORD;

  // 2. Verificação de hash
  const inputHash = await computeSha256(trimmed);
  const targetHash = (configuredHash || DEFAULT_PASSWORD_HASH).toLowerCase();
  const matchesHash = inputHash.toLowerCase() === targetHash;

  if (!matchesDirect && !matchesHash) {
    throw new Error("Senha Master incorreta. Verifique os caracteres e tente novamente.");
  }

  const session: AuthSession = {
    autenticado: true,
    tipo: "senha_master",
    email: ADMIN_EMAIL,
    nome: ADMIN_NAME,
    fotoUrl: null,
    autenticadoEm: new Date().toISOString(),
  };

  saveAuthSession(session, remember);
  return session;
}

/**
 * Listener opcional para sincronizar o estado com o Firebase Auth
 */
export function onAuthStateListener(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
