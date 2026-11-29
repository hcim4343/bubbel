/**
 * auth.tsx – alles rond accounts en inloggen, via de Moments-server.
 *
 * - Een account heeft een vaste id, een weergavenaam (niet uniek), een uniek gsm-nummer
 *   en een wachtwoord. Je logt in met gsm-nummer + wachtwoord.
 * - De server controleert het wachtwoord (bcrypt) en geeft een token terug; dat
 *   bewaren we op het toestel (zie api.ts), zodat je ingelogd blijft.
 * - Elk account heeft een uitnodigingscode voor de invite link.
 *
 * Gebruik in een scherm:
 *   const { user, logIn, logOut } = useAuth();
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, clearToken, getToken, setToken } from './api';

// Pushtoken van dit toestel (wordt bewaard door notifications.tsx). Hier herhaald om een
// kringverwijzing tussen de bestanden te vermijden.
const PUSH_TOKEN_KEY = 'moments.pushToken.v1';

/** De gegevens van een gebruiker die de app mag zien (zonder wachtwoordgegevens). */
export interface User {
  id: string; // vaste, unieke code per account; verandert nooit
  username: string; // weergavenaam, hoeft niet uniek te zijn
  phone: string; // uniek, altijd in internationaal formaat, bv. +32470123456
  createdAt: number; // tijdstip van aanmaken, in milliseconden sinds 1970
}

/** Antwoord van de server bij inloggen / registreren / account ophalen. */
interface AccountResponse {
  token?: string;
  user: User;
  inviteCode: string;
}

/**
 * Fout die we aan de gebruiker tonen.
 * `field` zegt bij welk invoerveld de fout hoort, zodat het scherm ze daar kan tonen.
 */
export class AuthError extends Error {
  constructor(
    message: string,
    public field?: 'username' | 'password' | 'phone' | 'currentPassword',
  ) {
    super(message);
  }
}

/** Zet een serverfout om naar een AuthError (met het juiste veld). */
function toAuthError(e: unknown): AuthError {
  if (e instanceof ApiError) return new AuthError(e.message, e.field as AuthError['field']);
  return new AuthError('Er ging iets mis. Probeer opnieuw.');
}

/** Zoekt wie bij een uitnodigingscode hoort (voor het invite-scherm). */
export async function findUserByInviteCode(code: string): Promise<Pick<User, 'id' | 'username'> | undefined> {
  try {
    const { inviter } = await api<{ inviter: { id: string; username: string } }>(`/api/invites/${encodeURIComponent(code)}`);
    return inviter;
  } catch {
    return undefined;
  }
}

/** Alles wat useAuth() teruggeeft. */
interface Auth {
  ready: boolean; // false zolang we bij het opstarten nog nakijken of je ingelogd bent
  user: User | null; // de ingelogde gebruiker, of null
  inviteCode: string | null; // jouw eigen uitnodigingscode
  signUp: (input: { username: string; password: string; phone: string }) => Promise<void>;
  logIn: (phone: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
  /** Naam, gsm-nummer en/of wachtwoord wijzigen. Vraagt altijd het huidige wachtwoord. */
  updateAccount: (input: { currentPassword: string; username?: string; phone?: string; newPassword?: string }) => Promise<void>;
}

const Ctx = createContext<Auth | null>(null);

/** Zet dit rond de hele app (gebeurt in src/app/_layout.tsx). */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<{ user: User; inviteCode: string } | null>(null);

  // Bij het opstarten: hebben we nog een token? Dan vragen we de server wie we zijn.
  useEffect(() => {
    (async () => {
      try {
        if (await getToken()) {
          const res = await api<AccountResponse>('/api/me');
          setAccount({ user: res.user, inviteCode: res.inviteCode });
        }
      } catch (e) {
        // Token verlopen of ongeldig: opnieuw inloggen. (Geen verbinding: token houden.)
        if (e instanceof ApiError && e.status === 401) await clearToken();
      }
      setReady(true);
    })();
  }, []);

  /** Bewaart het token en het account na inloggen of registreren. */
  const start = async (res: AccountResponse) => {
    if (res.token) await setToken(res.token);
    setAccount({ user: res.user, inviteCode: res.inviteCode });
  };

  const auth = useMemo<Auth>(
    () => ({
      ready,
      user: account?.user ?? null,
      inviteCode: account?.inviteCode ?? null,

      async signUp(input) {
        try {
          await start(await api<AccountResponse>('/api/register', { method: 'POST', body: input }));
        } catch (e) {
          throw toAuthError(e);
        }
      },

      async logIn(phone, password) {
        try {
          await start(await api<AccountResponse>('/api/login', { method: 'POST', body: { phone, password } }));
        } catch (e) {
          throw toAuthError(e);
        }
      },

      async logOut() {
        // Dit toestel afmelden voor pushmeldingen, zodat je na uitloggen niets meer krijgt.
        const pushToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
        if (pushToken) {
          await api('/api/push-token', { method: 'DELETE', body: { token: pushToken } }).catch(() => {});
          await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
        }
        await clearToken();
        setAccount(null);
      },

      async updateAccount(input) {
        try {
          const res = await api<AccountResponse>('/api/me', { method: 'PATCH', body: input });
          setAccount({ user: res.user, inviteCode: res.inviteCode });
        } catch (e) {
          throw toAuthError(e);
        }
      },
    }),
    [ready, account],
  );

  return <Ctx.Provider value={auth}>{children}</Ctx.Provider>;
}

/** Haal de inloggegevens en -functies op in een scherm of component. */
export function useAuth(): Auth {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}
