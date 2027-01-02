import { AuthRequest, exchangeCodeAsync, refreshAsync, revokeAsync, ResponseType } from 'expo-auth-session';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Google sign-in for the sync. The app only gets access to the files it creates itself
 * (`drive.file`), never to the rest of the user's Drive.
 *
 * The client IDs are not secrets. They are set at build time, one per way of installing
 * the app (see GOOGLE_SETUP.md): the main build and each pull request build have their own.
 */
const CLIENT_ID =
  (Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
    : process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID) ?? '';

const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};
const REFRESH_KEY = 'google-refresh-token';

let access: { token: string; until: number } | null = null;
let account: Account | null = null;

export type Account = { email: string; name: string };

/** Whether this build has a Google client to sign in with. */
export function isConfigured(): boolean {
  return CLIENT_ID !== '';
}

/**
 * Where Google sends the user back. Android clients use the package name as the scheme;
 * iOS clients use the client ID reversed.
 */
function redirectUri(): string {
  if (Platform.OS === 'ios') {
    return `com.googleusercontent.apps.${CLIENT_ID.replace('.apps.googleusercontent.com', '')}:/oauth2redirect`;
  }
  const scheme = Constants.expoConfig?.scheme;
  return `${Array.isArray(scheme) ? scheme[0] : scheme}:/oauth2redirect`;
}

export function isSignedIn(): boolean {
  return SecureStore.getItem(REFRESH_KEY) !== null;
}

/** Opens Google's sign-in page. Returns false when the user gave up. */
export async function signIn(): Promise<boolean> {
  if (!isConfigured()) throw new Error("Cette version de l'app n'a pas de client Google.");
  const request = new AuthRequest({
    clientId: CLIENT_ID,
    redirectUri: redirectUri(),
    responseType: ResponseType.Code,
    scopes: SCOPES,
    usePKCE: true,
    // Without it Google gives no refresh token and the user would sign in every hour.
    extraParams: { access_type: 'offline', prompt: 'consent' },
  });
  const result = await request.promptAsync(DISCOVERY);
  if (result.type !== 'success') return false;
  const tokens = await exchangeCodeAsync(
    {
      clientId: CLIENT_ID,
      code: result.params.code,
      redirectUri: redirectUri(),
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    DISCOVERY
  );
  if (!tokens.refreshToken) throw new Error("Google n'a pas donné d'autorisation durable.");
  await SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken);
  account = null;
  access = { token: tokens.accessToken, until: Date.now() + (tokens.expiresIn ?? 3600) * 1000 };
  return true;
}

/** A valid access token, renewed when needed. */
export async function accessToken(): Promise<string> {
  if (access && access.until - Date.now() > 60_000) return access.token;
  const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  if (!refreshToken) throw new Error('Non connecté à Google.');
  try {
    const tokens = await refreshAsync({ clientId: CLIENT_ID, refreshToken }, DISCOVERY);
    access = { token: tokens.accessToken, until: Date.now() + (tokens.expiresIn ?? 3600) * 1000 };
    return access.token;
  } catch (error) {
    // The user removed the app's access from their Google account: ask them to sign in again.
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    access = null;
    throw error;
  }
}

/**
 * Who is signed in. Asked to Drive, which answers with the `drive.file` scope alone, so that
 * nobody has to sign in again or give a new permission.
 */
export async function currentAccount(): Promise<Account> {
  if (account) return account;
  const response = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  });
  if (!response.ok) throw new Error(`Google a répondu ${response.status}.`);
  const { user } = (await response.json()) as { user?: { displayName?: string; emailAddress?: string } };
  if (!user?.emailAddress) throw new Error("Google n'a pas donné d'adresse.");
  account = { email: user.emailAddress, name: user.displayName ?? '' };
  return account;
}

export async function signOut(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  access = null;
  account = null;
  await SecureStore.deleteItemAsync(REFRESH_KEY);
  if (refreshToken) await revokeAsync({ token: refreshToken, clientId: CLIENT_ID }, DISCOVERY).catch(() => false);
}
