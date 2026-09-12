import { initializeApp } from "firebase/app";
import { 
  getFirestore,
  doc, 
  getDocFromServer,
  Firestore 
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);

// Inicialização oficial do Cloud Firestore com o banco dedicado da EMDRA
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

/**
 * Tipos de operações do Firestore para o tratador de erros
 */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/**
 * Interface para informações detalhadas de erro do Firestore (Requisito da Skill)
 */
export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

/**
 * Tratador de erros centralizado do Firestore
 */
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  // Se for erro de offline, apenas logamos um aviso no console ao invés de estourar erro fatal
  if (errorMessage.includes('client is offline')) {
    console.warn(`[Firestore Offline] Operação ${operationType} em ${path} será processada via cache.`);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  
  // Se for erro de permissão, lançamos o erro formatado exigido pela Skill
  if (
    errorMessage.includes('Missing or insufficient permissions') ||
    errorMessage.includes('permission-denied')
  ) {
    throw new Error(JSON.stringify(errInfo));
  }
}

/**
 * Validação de conexão inicial (Requisito da Skill) - Silenciosa
 */
async function testConnection(firestoreDb: Firestore) {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore: Conexão offline ou aguardando rede.");
    }
  }
}

testConnection(db);
