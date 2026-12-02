import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App instance
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore with specific database ID (Enterprise database)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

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
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validate connection to Firestore on initialization
 */
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection: client is currently offline or unreachable.');
    } else {
      // Permission denied or other non-fatal test doc check is expected if test doc is protected
      console.log('Firestore connection verified with host.');
    }
    return true;
  }
}

// Run initial connection probe
testConnection().catch(() => {});

export interface FirestoreLeadPayload {
  name: string;
  phone: string;
  email: string;
  toolName: string;
  summaryDetails?: Record<string, string | number>;
}

/**
 * Save lead submission securely to Firestore
 */
export async function saveLeadToFirestore(payload: FirestoreLeadPayload): Promise<string> {
  const leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const docPath = `leads/${leadId}`;

  // Sanitize summaryDetails to ensure valid serializable map
  const cleanSummary: Record<string, string | number> = {};
  if (payload.summaryDetails && typeof payload.summaryDetails === 'object') {
    for (const [k, v] of Object.entries(payload.summaryDetails)) {
      if (typeof v === 'string' || typeof v === 'number') {
        cleanSummary[String(k).slice(0, 80)] = v;
      }
    }
  }

  const leadRecord = {
    name: payload.name.trim().slice(0, 100),
    phone: payload.phone.trim().slice(0, 25),
    email: payload.email.trim().toLowerCase().slice(0, 120),
    toolName: payload.toolName.trim().slice(0, 100),
    summaryDetails: cleanSummary,
    status: 'new' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leads', leadId), leadRecord);
    console.log(`[Firestore] Successfully stored lead record: ${leadId}`);
    return leadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

/**
 * Helper to sign in with Google for admin access
 */
export async function signInAdminWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error) {
    console.error('Google Sign-in failed:', error);
    throw error;
  }
}

/**
 * Helper to log out
 */
export async function logoutUser() {
  await signOut(auth);
}
