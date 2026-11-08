/**
 * expo-router treats every incoming system URL as a route. The OAuth callback is not one: Google
 * returns to `<AppAuth scheme>:/oauth2redirect?code=…`, which has no screen behind it, so the router
 * would navigate to its built-in "Unmatched Route" page and cover the login screen while
 * expo-auth-session is still exchanging the code. Returning null keeps the router out of a flow that
 * expo-auth-session already listens for on its own.
 */
const OAUTH_CALLBACK_PATH = 'oauth2redirect';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
  return path.includes(OAUTH_CALLBACK_PATH) ? null : path;
}
