import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
  limit,
  orderBy,
  serverTimestamp,
  increment,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ScrapeHistorySession } from '../types/lead';

export const SUPER_ADMIN_EMAIL = 'zjutsublack@gmail.com';

export type UserAccessStatus = 'pending' | 'active' | 'blocked';
export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  provider: 'google.com' | 'github.com' | 'password';
  status: UserAccessStatus;
  role: UserRole;
  totalScrapes: number;
  totalLeadsScraped: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

export interface CloudSessionSummary {
  id: string;
  ownerId: string;
  note: string;
  keywords: string[];
  uniqueLeads: number;
  emailsFound: number;
  phonesFound: number;
  avgSeoScore: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const githubProvider = new GithubAuthProvider();
githubProvider.addScope('user:email');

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
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. ');
    }
  }
}

void testConnection();

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

function resolveProvider(user: User): 'google.com' | 'github.com' | 'password' {
  if (user.providerData.some((p) => p.providerId === 'google.com')) {
    return 'google.com';
  }
  if (user.providerData.some((p) => p.providerId === 'github.com')) {
    return 'github.com';
  }
  return 'password';
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithGithub(): Promise<User> {
  const cred = await signInWithPopup(auth, githubProvider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = displayName.trim().slice(0, 120);
  if (trimmedName) {
    await updateProfile(cred.user, { displayName: trimmedName });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Email must be verified before provisioning user profile.');
  }

  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;

  try {
    const snap = await getDoc(userRef);
    const provider = resolveProvider(user);
    const safeName = (user.displayName || user.email.split('@')[0] || 'User').slice(0, 120);
    const safePhoto = (user.photoURL || '').slice(0, 500);

    if (!snap.exists()) {
      const superAdmin = isSuperAdminEmail(user.email);
      const newProfile = {
        uid: user.uid,
        email: user.email,
        displayName: safeName,
        photoURL: safePhoto,
        provider,
        status: superAdmin ? ('active' as const) : ('pending' as const),
        role: superAdmin ? ('admin' as const) : ('user' as const),
        totalScrapes: 0,
        totalLeadsScraped: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfile);
      return {
        ...newProfile,
        createdAt: null,
        updatedAt: null,
        lastLoginAt: null,
      };
    }

    const existing = snap.data() as UserProfile;

    // Blocked accounts cannot refresh profile per Firestore rules
    if (existing.status !== 'blocked') {
      await updateDoc(userRef, {
        displayName: safeName || existing.displayName || '',
        photoURL: safePhoto || existing.photoURL || '',
        provider,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      ...existing,
      displayName: existing.status !== 'blocked' ? safeName || existing.displayName : existing.displayName,
      photoURL: existing.status !== 'blocked' ? safePhoto || existing.photoURL : existing.photoURL,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      onProfile(snap.data() as UserProfile);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserAccess(params: {
  targetUid: string;
  targetEmail: string;
  status: UserAccessStatus;
  role: UserRole;
  currentAdminUid: string;
  roleChanged: boolean;
}): Promise<void> {
  const { targetUid, targetEmail, status, role, currentAdminUid, roleChanged } = params;
  const userPath = `users/${targetUid}`;

  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status,
      role,
      updatedAt: serverTimestamp(),
    });

    if (roleChanged) {
      const adminRef = doc(db, 'admins', targetUid);
      if (role === 'admin') {
        await setDoc(adminRef, {
          uid: targetUid,
          email: targetEmail,
          grantedBy: currentAdminUid,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(adminRef);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function incrementUserScrapeStats(
  uid: string,
  addedLeads: number
): Promise<void> {
  const path = `users/${uid}`;
  const safeAdded = Math.max(0, Math.round(addedLeads));
  try {
    await updateDoc(doc(db, 'users', uid), {
      totalScrapes: increment(1),
      totalLeadsScraped: increment(safeAdded),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudSessionSummary(
  uid: string,
  session: ScrapeHistorySession
): Promise<void> {
  const safeId = session.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `sess-${Date.now()}`;
  const path = `users/${uid}/sessions/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sessions', safeId), {
      id: safeId,
      ownerId: uid,
      note: (session.note || 'Scrape Session').slice(0, 200),
      keywords: session.keywords.slice(0, 50).map((k) => String(k).slice(0, 160)),
      uniqueLeads: Math.max(0, Math.round(session.uniqueLeads)),
      emailsFound: Math.max(0, Math.round(session.emailsFound)),
      phonesFound: Math.max(0, Math.round(session.phonesFound)),
      avgSeoScore:
        session.avgSeoScore == null
          ? -1
          : Math.max(0, Math.min(100, Math.round(session.avgSeoScore))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listCloudSessionSummaries(uid: string): Promise<CloudSessionSummary[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudSessionSummary);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
