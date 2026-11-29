/**
 * api.ts – praten met de Moments-server (zie de map server/).
 *
 * Het adres van de server komt uit de omgevingsvariabele EXPO_PUBLIC_API_URL
 * (bv. https://moments-server.up.railway.app). Lokaal is dat standaard
 * http://localhost:3000.
 *
 * Na het inloggen bewaren we een "token" op het toestel; dat sturen we mee in elke
 * vraag zodat de server weet wie je bent.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const TOKEN_KEY = 'moments.token.v1';

/** Fout van de server, met optioneel het veld waar ze bij hoort (bv. "phone"). */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public field?: string,
  ) {
    super(message);
  }
}

export const getToken = () => AsyncStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => AsyncStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => AsyncStorage.removeItem(TOKEN_KEY);

/**
 * Doet een vraag aan de server en geeft het antwoord (JSON) terug.
 * Gooit een ApiError met een leesbare melding als het misloopt.
 */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError('Geen verbinding met de server. Controleer je internet.', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? 'Er ging iets mis.', res.status, json.field);
  return json as T;
}
