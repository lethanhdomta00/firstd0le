export interface FirebaseConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly appId: string;
}

export interface FirebaseUserLike {
  readonly uid: string;
  readonly displayName: string | null;
  readonly photoURL: string | null;
  readonly isAnonymous: boolean;
  readonly providerData: ReadonlyArray<{
    readonly providerId?: string;
    readonly displayName?: string | null;
    readonly photoURL?: string | null;
  }>;
}

export interface FirebaseAuthLike {
  readonly currentUser: FirebaseUserLike | null;
}

export interface FirebaseModules {
  readonly app: unknown;
  readonly auth: FirebaseAuthLike;
  readonly db: unknown;
  readonly authApi: {
    GoogleAuthProvider: new () => unknown;
    FacebookAuthProvider: new () => unknown;
    TwitterAuthProvider: new () => unknown;
    OAuthProvider: new (providerId: string) => unknown;
    signInAnonymously: (auth: FirebaseAuthLike) => Promise<{ user: FirebaseUserLike }>;
    signInWithPopup: (auth: FirebaseAuthLike, provider: unknown) => Promise<{ user: FirebaseUserLike }>;
    signInWithRedirect: (auth: FirebaseAuthLike, provider: unknown) => Promise<void>;
    linkWithPopup: (user: FirebaseUserLike, provider: unknown) => Promise<{ user: FirebaseUserLike }>;
    linkWithRedirect: (user: FirebaseUserLike, provider: unknown) => Promise<void>;
    getRedirectResult: (auth: FirebaseAuthLike) => Promise<{ user: FirebaseUserLike } | null>;
    signOut: (auth: FirebaseAuthLike) => Promise<void>;
    onAuthStateChanged: (auth: FirebaseAuthLike, cb: (user: FirebaseUserLike | null) => void) => () => void;
  };
  readonly firestoreApi: {
    doc: (db: unknown, ...pathSegments: string[]) => unknown;
    collection: (db: unknown, ...pathSegments: string[]) => unknown;
    getDoc: (ref: unknown) => Promise<{ exists(): boolean; data(): Record<string, unknown> | undefined }>;
    setDoc: (ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }) => Promise<void>;
    getDocs: (q: unknown) => Promise<{
      docs: Array<{ id: string; data(): Record<string, unknown> }>;
    }>;
    query: (colRef: unknown, ...constraints: unknown[]) => unknown;
    orderBy: (fieldPath: string, directionStr?: 'asc' | 'desc') => unknown;
    limit: (n: number) => unknown;
    serverTimestamp: () => unknown;
  };
}

const FIREBASE_SDK_VERSION = '11.1.0';

export function readFirebaseConfig(): FirebaseConfig | null {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim() ?? '';
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '';
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '';
  const storageBucket = env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '';
  const messagingSenderId = env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '';
  const appId = env.VITE_FIREBASE_APP_ID?.trim() ?? '';

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: storageBucket || `${projectId}.appspot.com`,
    messagingSenderId,
    appId,
  };
}

export function hasFirebaseConfig(): boolean {
  return readFirebaseConfig() !== null;
}

let cachedModulesPromise: Promise<FirebaseModules | null> | null = null;

/**
 * Lazily loads Firebase modular SDK from Google's official CDN only when
 * external login is enabled and valid VITE_FIREBASE_* config is provided.
 * Zero network cost and zero bundle overhead for CrazyGames / Yandex / GD builds.
 */
export function loadFirebaseModules(): Promise<FirebaseModules | null> {
  const config = readFirebaseConfig();
  if (!config || typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedModulesPromise) {
    return cachedModulesPromise;
  }

  cachedModulesPromise = (async () => {
    try {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
      const [appMod, authMod, fsMod] = await Promise.all([
        import(/* @vite-ignore */ `${base}/firebase-app.js`),
        import(/* @vite-ignore */ `${base}/firebase-auth.js`),
        import(/* @vite-ignore */ `${base}/firebase-firestore.js`),
      ]);

      const apps = typeof appMod.getApps === 'function' ? appMod.getApps() : [];
      const app = apps.length > 0 ? appMod.getApp() : appMod.initializeApp(config);
      const auth = authMod.getAuth(app) as FirebaseAuthLike;
      const db = fsMod.getFirestore(app);

      return {
        app,
        auth,
        db,
        authApi: {
          GoogleAuthProvider: authMod.GoogleAuthProvider,
          FacebookAuthProvider: authMod.FacebookAuthProvider,
          TwitterAuthProvider: authMod.TwitterAuthProvider,
          OAuthProvider: authMod.OAuthProvider,
          signInAnonymously: authMod.signInAnonymously,
          signInWithPopup: authMod.signInWithPopup,
          signInWithRedirect: authMod.signInWithRedirect,
          linkWithPopup: authMod.linkWithPopup,
          linkWithRedirect: authMod.linkWithRedirect,
          getRedirectResult: authMod.getRedirectResult,
          signOut: authMod.signOut,
          onAuthStateChanged: authMod.onAuthStateChanged,
        },
        firestoreApi: {
          doc: fsMod.doc,
          collection: fsMod.collection,
          getDoc: fsMod.getDoc,
          setDoc: fsMod.setDoc,
          getDocs: fsMod.getDocs,
          query: fsMod.query,
          orderBy: fsMod.orderBy,
          limit: fsMod.limit,
          serverTimestamp: fsMod.serverTimestamp,
        },
      };
    } catch (err) {
      console.warn('[Firebase] Failed to initialize SDK:', err);
      return null;
    }
  })();

  return cachedModulesPromise;
}
