/**
 * auth.tsx – alles rond accounts en inloggen.
 *
 * Hoe het nu werkt:
 * - Elk account heeft een vaste, unieke `id`. Alles in de app (vrienden, bubbels,
 *   momenten, de sessie) verwijst naar mensen via die id.
 * - De gebruikersnaam is gewoon een weergavenaam: twee mensen mogen dezelfde naam hebben.
 * - Het gsm-nummer is wel uniek per account. Daarmee log je in (samen met je wachtwoord).
 * - Elk account heeft een eigen uitnodigingscode voor de invite link (zie data.tsx).
 * - Accounts worden LOKAAL bewaard, op dit toestel (AsyncStorage = localStorage op web).
 * - Het wachtwoord zelf wordt nooit opgeslagen, enkel een "hash": een onomkeerbare
 *   vingerafdruk van (salt + wachtwoord). Bij het inloggen hashen we wat de gebruiker
 *   intypt opnieuw en vergelijken we de twee hashes.
 * - De "sessie" is de id van wie ingelogd is, ook lokaal bewaard, zodat je ingelogd
 *   blijft na het herladen of herstarten van de app.
 *
 * Let op: dit is een tijdelijke oplossing zonder server. Accounts bestaan alleen op
 * dit toestel en dit is geen echte beveiliging. Later vervangen we de inhoud van
 * signUp / logIn / logOut / updateAccount door calls naar een echte backend; de rest
 * van de app (schermen) hoeft daarvoor niet te veranderen.
 *
 * Gebruik in een scherm:
 *   const { user, logIn, logOut } = useAuth();
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { normalizePhone, normalizeUsername } from './validation';

/** De gegevens van een gebruiker die de app mag zien (zonder wachtwoordgegevens). */
export interface User {
  id: string; // vaste, unieke code per account; verandert nooit
  username: string; // weergavenaam, hoeft niet uniek te zijn
  phone: string; // uniek, altijd in internationaal formaat, bv. +32470123456
  createdAt: number; // tijdstip van aanmaken, in milliseconden sinds 1970
}

/** Hoe een account echt opgeslagen wordt: de gebruiker + wachtwoordgegevens + uitnodigingscode. */
interface StoredAccount extends User {
  salt: string; // willekeurige tekst per account, maakt de hash uniek
  passwordHash: string; // SHA-256 van `${salt}:${wachtwoord}`
  inviteCode: string; // geheime code in jouw invite link
}

// Sleutels waaronder we de gegevens in de lokale opslag bewaren.
const ACCOUNTS_KEY = 'moments.accounts.v1'; // lijst van alle accounts op dit toestel
const SESSION_KEY = 'moments.session.v1'; // id van wie nu ingelogd is

/** Nieuwe willekeurige uitnodigingscode: 12 tekens, moeilijk te raden. */
function newInviteCode(): string {
  return Crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/**
 * Leest alle opgeslagen accounts. Geeft een lege lijst terug als er niets is of als lezen mislukt.
 * Oudere accounts zonder `id` of `inviteCode` krijgen die hier automatisch (en worden meteen bewaard).
 */
async function loadAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    const accounts: StoredAccount[] = raw ? JSON.parse(raw) : [];
    if (accounts.some((a) => !a.id || !a.inviteCode)) {
      const fixed = accounts.map((a) => ({
        ...a,
        id: a.id || Crypto.randomUUID(),
        inviteCode: a.inviteCode || newInviteCode(),
      }));
      await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(fixed));
      return fixed;
    }
    return accounts;
  } catch {
    return [];
  }
}

/**
 * Alle gebruikers op dit toestel, zonder wachtwoordgegevens.
 * Gebruikt om namen en gsm-nummers te tonen bij vrienden, bubbels en momenten.
 * (Met een echte server wordt dit een opvraging van enkel je eigen vrienden.)
 */
export async function listUsers(): Promise<User[]> {
  return (await loadAccounts()).map(toUser);
}

/** Zoekt wie bij een uitnodigingscode hoort (voor het invite-scherm). */
export async function findUserByInviteCode(code: string): Promise<User | undefined> {
  const acc = (await loadAccounts()).find((a) => a.inviteCode === code);
  return acc ? toUser(acc) : undefined;
}

/** Maakt de hash van een wachtwoord met de salt van het account. */
async function hash(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
}

/** Haalt de geheime velden weg, zodat schermen enkel de "veilige" gegevens krijgen. */
const toUser = ({ id, username, phone, createdAt }: StoredAccount): User => ({ id, username, phone, createdAt });

/**
 * Fout die we aan de gebruiker tonen.
 * `field` zegt bij welk invoerveld de fout hoort, zodat het scherm ze daar kan tonen.
 * Zonder `field` is het een algemene fout voor het hele formulier.
 */
export class AuthError extends Error {
  constructor(
    message: string,
    public field?: 'username' | 'password' | 'phone' | 'currentPassword',
  ) {
    super(message);
  }
}

/** Alles wat useAuth() teruggeeft. */
interface Auth {
  ready: boolean; // false zolang we bij het opstarten nog de sessie aan het inlezen zijn
  user: User | null; // de ingelogde gebruiker, of null als niemand ingelogd is
  inviteCode: string | null; // jouw eigen uitnodigingscode (voor je invite link)
  /** Nieuw account maken en meteen inloggen. */
  signUp: (input: { username: string; password: string; phone: string }) => Promise<void>;
  /** Inloggen met gsm-nummer en wachtwoord. */
  logIn: (phone: string, password: string) => Promise<void>;
  /** Uitloggen (het account blijft bestaan). */
  logOut: () => Promise<void>;
  /** Gebruikersnaam en/of wachtwoord wijzigen. Vraagt altijd het huidige wachtwoord. */
  updateAccount: (input: { currentPassword: string; username?: string; newPassword?: string }) => Promise<void>;
}

// React-context: zo kan elk scherm met useAuth() aan dezelfde gegevens.
const Ctx = createContext<Auth | null>(null);

/**
 * Zet dit rond de hele app (gebeurt in src/app/_layout.tsx).
 * Houdt bij wie ingelogd is en biedt de functies hierboven aan.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null); // het ingelogde account

  // Bij het opstarten: kijk of er nog iemand ingelogd was en zet die terug.
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(SESSION_KEY);
        if (saved) {
          // Oudere sessies bewaarden de gebruikersnaam in plaats van de id; beide worden herkend.
          const acc = (await loadAccounts()).find((a) => a.id === saved || a.username === saved);
          if (acc) {
            setAccount(acc);
            await AsyncStorage.setItem(SESSION_KEY, acc.id);
          }
        }
      } catch {}
      setReady(true); // nu weten we het: ingelogd of niet
    })();
  }, []);

  /** Inloggen als dit account: sessie bewaren en de app laten bijwerken. */
  const startSession = async (acc: StoredAccount) => {
    await AsyncStorage.setItem(SESSION_KEY, acc.id);
    setAccount(acc);
  };

  // useMemo: maak dit object alleen opnieuw als `ready` of het account verandert,
  // zodat schermen niet onnodig opnieuw tekenen.
  const auth = useMemo<Auth>(
    () => ({
      ready,
      user: account ? toUser(account) : null,
      inviteCode: account?.inviteCode ?? null,

      async signUp({ username, password, phone }) {
        const p = normalizePhone(phone);
        const accounts = await loadAccounts();

        // Alleen het gsm-nummer moet uniek zijn; namen mogen dubbel voorkomen.
        if (accounts.some((a) => a.phone === p)) {
          throw new AuthError('Er is al een account met dit gsm-nummer.', 'phone');
        }

        // Nieuwe willekeurige salt per account, dan het wachtwoord hashen.
        const salt = Crypto.randomUUID();
        const acc: StoredAccount = {
          id: Crypto.randomUUID(),
          username: normalizeUsername(username),
          phone: p,
          createdAt: Date.now(),
          salt,
          passwordHash: await hash(password, salt),
          inviteCode: newInviteCode(),
        };

        // Opslaan en de gebruiker meteen inloggen.
        await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, acc]));
        await startSession(acc);
      },

      async logIn(phone, password) {
        const p = normalizePhone(phone); // "0470 12 34 56" en "+32470123456" zijn hetzelfde nummer
        const acc = (await loadAccounts()).find((a) => a.phone === p);
        // Zelfde melding voor "onbekend nummer" en "fout wachtwoord":
        // zo kan niemand uitzoeken welke nummers een account hebben.
        if (!acc || (await hash(password, acc.salt)) !== acc.passwordHash) {
          throw new AuthError('Gsm-nummer of wachtwoord klopt niet.');
        }
        await startSession(acc);
      },

      async logOut() {
        // Enkel de sessie wissen; het account zelf blijft bestaan.
        await AsyncStorage.removeItem(SESSION_KEY);
        setAccount(null);
      },

      async updateAccount({ currentPassword, username, newPassword }) {
        if (!account) throw new AuthError('Je bent niet ingelogd.');
        const accounts = await loadAccounts();
        const i = accounts.findIndex((a) => a.id === account.id);
        if (i < 0) throw new AuthError('Account niet gevonden.');
        const acc = accounts[i];

        // Eerst bevestigen dat het echt de eigenaar is: huidig wachtwoord moet kloppen.
        if ((await hash(currentPassword, acc.salt)) !== acc.passwordHash) {
          throw new AuthError('Je huidige wachtwoord klopt niet.', 'currentPassword');
        }

        // Kopie van het account waarin we de wijzigingen zetten.
        const next: StoredAccount = { ...acc };
        // Nieuwe naam (mag dezelfde zijn als die van iemand anders).
        if (username !== undefined) next.username = normalizeUsername(username);
        // Nieuw wachtwoord (alleen als er een is ingevuld): nieuwe salt + nieuwe hash.
        if (newPassword) {
          next.salt = Crypto.randomUUID();
          next.passwordHash = await hash(newPassword, next.salt);
        }

        // Het gewijzigde account op dezelfde plek in de lijst zetten en alles opslaan.
        const updated = [...accounts];
        updated[i] = next;
        await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(updated));
        setAccount(next);
      },
    }),
    [ready, account],
  );

  return <Ctx.Provider value={auth}>{children}</Ctx.Provider>;
}

/** Haal de inloggegevens en -functies op in een scherm of component. */
export function useAuth(): Auth {
  const a = useContext(Ctx);
  // Gebeurt alleen als iemand vergeet <AuthProvider> rond de app te zetten.
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}
