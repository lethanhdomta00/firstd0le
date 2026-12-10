import { FirebaseModules, FirebaseUserLike, hasFirebaseConfig, loadFirebaseModules } from './firebaseSdk';

export type OAuthProviderType = 'google' | 'facebook' | 'twitter' | 'apple';

export interface AuthUserProfile {
  readonly uid: string;
  readonly displayName: string;
  readonly photoURL: string | null;
  readonly providerId: string;
  readonly isAnonymous: boolean;
}

export interface SignInOutcome {
  readonly user: AuthUserProfile;
  readonly mergedFromGuest: boolean;
}

function resolveAvatarPhotoUrl(rawUrl: string | null | undefined, providerId: string): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (providerId === 'facebook.com' && trimmed.includes('graph.facebook.com') && !trimmed.includes('type=')) {
    return `${trimmed}${trimmed.includes('?') ? '&' : '?'}type=large`;
  }
  return trimmed;
}

function mapFirebaseUser(u: FirebaseUserLike): AuthUserProfile {
  const providerWithProfile = u.providerData.find((p) => Boolean(p.photoURL || p.displayName));
  const providerId = u.isAnonymous
    ? 'anonymous'
    : (u.providerData[0]?.providerId ?? 'oauth');
  const displayName =
    u.displayName?.trim() ||
    providerWithProfile?.displayName?.trim() ||
    'Player';
  const rawPhoto = u.photoURL ?? providerWithProfile?.photoURL ?? null;
  return {
    uid: u.uid,
    displayName,
    photoURL: resolveAvatarPhotoUrl(rawPhoto, providerId),
    providerId,
    isAnonymous: u.isAnonymous,
  };
}

export type AuthErrorKind =
  | 'account_exists'
  | 'unauthorized_domain'
  | 'provider_disabled'
  | 'popup_closed'
  | 'generic';

export function extractFirebaseAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export function classifyAuthError(err: unknown): AuthErrorKind {
  const code = extractFirebaseAuthErrorCode(err);
  if (code === 'auth/account-exists-with-different-credential' || code === 'auth/email-already-in-use') {
    return 'account_exists';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'unauthorized_domain';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'provider_disabled';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'popup_closed';
  }
  return 'generic';
}

function createOAuthProvider(mod: FirebaseModules, provider: OAuthProviderType): unknown {
  switch (provider) {
    case 'google':
      return new mod.authApi.GoogleAuthProvider();
    case 'facebook': {
      const fb = new mod.authApi.FacebookAuthProvider() as { addScope?: (s: string) => void };
      fb.addScope?.('public_profile');
      fb.addScope?.('email');
      return fb;
    }
    case 'twitter':
      return new mod.authApi.TwitterAuthProvider();
    case 'apple': {
      const apple = new mod.authApi.OAuthProvider('apple.com') as { addScope?: (s: string) => void };
      apple.addScope?.('email');
      apple.addScope?.('name');
      return apple;
    }
  }
}

export class AuthService {
  private enabled = false;
  private modules: FirebaseModules | null = null;
  private currentUser: AuthUserProfile | null = null;
  private listeners: Array<(user: AuthUserProfile | null) => void> = [];
  private unsubscribeAuth: (() => void) | null = null;

  public async init(supportsExternalLogin: boolean): Promise<void> {
    this.enabled = supportsExternalLogin && hasFirebaseConfig();
    if (!this.enabled) {
      this.modules = null;
      this.currentUser = null;
      return;
    }

    this.modules = await loadFirebaseModules();
    if (!this.modules) {
      this.enabled = false;
      return;
    }

    this.unsubscribeAuth?.();
    this.unsubscribeAuth = this.modules.authApi.onAuthStateChanged(this.modules.auth, (fbUser) => {
      this.currentUser = fbUser ? mapFirebaseUser(fbUser) : null;
      this.emitChange();
    });

    try {
      const redirectResult = await this.modules.authApi.getRedirectResult(this.modules.auth);
      if (redirectResult?.user) {
        this.currentUser = mapFirebaseUser(redirectResult.user);
        this.emitChange();
      }
    } catch (err) {
      console.warn('[Auth] Redirect sign-in error:', extractFirebaseAuthErrorCode(err), err);
    }
  }

  public isAvailable(): boolean {
    return this.enabled && this.modules !== null;
  }

  public isConfigured(): boolean {
    return hasFirebaseConfig();
  }

  public getCurrentUser(): AuthUserProfile | null {
    return this.currentUser;
  }

  public getModules(): FirebaseModules | null {
    return this.modules;
  }

  public onChange(cb: (user: AuthUserProfile | null) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== cb);
    };
  }

  private emitChange(): void {
    for (const cb of this.listeners) {
      cb(this.currentUser);
    }
  }

  public async signInAsGuest(): Promise<AuthUserProfile | null> {
    if (!this.modules) return null;
    if (this.modules.auth.currentUser) {
      return mapFirebaseUser(this.modules.auth.currentUser);
    }
    const cred = await this.modules.authApi.signInAnonymously(this.modules.auth);
    this.currentUser = mapFirebaseUser(cred.user);
    this.emitChange();
    return this.currentUser;
  }

  public async signInWithProvider(provider: OAuthProviderType): Promise<SignInOutcome | null> {
    if (!this.modules) return null;
    const mod = this.modules;
    const authProvider = createOAuthProvider(mod, provider);
    const activeFbUser = mod.auth.currentUser;

    // Preserve guest progress by linking anonymous account to OAuth provider first
    if (activeFbUser?.isAnonymous) {
      try {
        const linked = await mod.authApi.linkWithPopup(activeFbUser, authProvider);
        const mapped = mapFirebaseUser(linked.user);
        this.currentUser = mapped;
        this.emitChange();
        return { user: mapped, mergedFromGuest: false };
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
          const cred = await mod.authApi.signInWithPopup(mod.auth, authProvider);
          const mapped = mapFirebaseUser(cred.user);
          this.currentUser = mapped;
          this.emitChange();
          return { user: mapped, mergedFromGuest: true };
        }
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await mod.authApi.linkWithRedirect(activeFbUser, authProvider);
          return null;
        }
        throw err;
      }
    }

    try {
      const cred = await mod.authApi.signInWithPopup(mod.auth, authProvider);
      const mapped = mapFirebaseUser(cred.user);
      this.currentUser = mapped;
      this.emitChange();
      return { user: mapped, mergedFromGuest: false };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await mod.authApi.signInWithRedirect(mod.auth, authProvider);
        return null;
      }
      throw err;
    }
  }

  public async signOut(): Promise<void> {
    if (!this.modules) return;
    await this.modules.authApi.signOut(this.modules.auth);
    this.currentUser = null;
    this.emitChange();
  }
}
