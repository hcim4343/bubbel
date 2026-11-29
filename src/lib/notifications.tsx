/**
 * notifications.tsx – meldingen bij nieuwe momenten, en je meldingsinstellingen.
 *
 * Hoe het werkt:
 * - Zet je meldingen aan (tabblad "ik"), dan vraagt de app toestemming aan je gsm/browser.
 * - Telkens er een NIEUW moment voor jou is (op je homepagina), krijg je één melding.
 *   Geen herinneringen, geen tweede melding voor hetzelfde moment.
 * - Tijdens je rustige uren (standaard 23:00–08:00) komt er geen melding.
 * - Per bubbel van jou kies je een geluid, een kleur, of "stil". Deelt iemand uit die
 *   bubbel iets, dan krijg je de melding met die instellingen. Voor vrienden die in geen
 *   enkele bubbel van je zitten, gelden de standaardinstellingen.
 *
 * Twee manieren om meldingen te krijgen:
 * - ECHTE PUSH (Android/iPhone, echte build): de app registreert een pushtoken bij de
 *   server, en de server stuurt de melding als iemand iets deelt, ook als de app dicht is.
 *   Daarom bewaren we je instellingen ook op de server (met je tijdzone, voor de rustige uren).
 * - LOKAAL (web, of Expo Go zonder push): zolang de app/pagina open is, kijkt ze zelf
 *   elke 15 seconden of er iets nieuws is en toont dan een melding.
 *
 * Gebruik in een scherm:
 *   const { settings, enable, setBubbleStyle } = useNotifications();
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useAuth } from './auth';
import { useData } from './data';
import { feelingsOf, feelingText } from './feelings';
import { api } from './api';
import { getPermission, getPushToken, Permission, playSound, requestPermission, showNotification } from './notify';
import { NOTIFY_COLORS, SoundId } from './sounds';
import { describeTime, minutesOfDay } from './time';

/** Hoe een melding klinkt en eruitziet. */
export interface NotifyStyle {
  sound: SoundId;
  color: string; // hex-kleur, bv. "#D4643A"
  silent: boolean; // true = geen melding (je ziet het moment wel in de app)
}

/** Al je meldingsinstellingen. */
export interface NotifySettings {
  enabled: boolean; // meldingen aan of uit (los van de toestemming van gsm/browser)
  quietFrom: number; // begin rustige uren, minuten sinds middernacht (bv. 23:00 = 1380)
  quietTo: number; // einde rustige uren (bv. 08:00 = 480)
  quietOn: boolean; // rustige uren gebruiken?
  defaultStyle: NotifyStyle; // voor vrienden buiten je bubbels
  bubbles: Record<string, NotifyStyle>; // per bubbel-id
}

const DEFAULT_STYLE: NotifyStyle = { sound: 'standaard', color: NOTIFY_COLORS[0].hex, silent: false };
const DEFAULT_SETTINGS: NotifySettings = {
  enabled: false,
  quietFrom: 23 * 60,
  quietTo: 8 * 60,
  quietOn: true,
  defaultStyle: DEFAULT_STYLE,
  bubbles: {},
};

// Sleutels in de lokale opslag, per gebruiker (meerdere accounts op één toestel).
const settingsKey = (userId: string) => `moments.notify.v1.${userId}`;
const seenKey = (userId: string) => `moments.seen.v1.${userId}`; // momenten waarvoor al een melding was
/** Het pushtoken van dit toestel (om het bij uitloggen af te melden, zie auth.tsx). */
export const PUSH_TOKEN_KEY = 'moments.pushToken.v1';

/** De tijdzone van dit toestel, bv. "Europe/Brussels" (de server rekent er de rustige uren mee). */
const timezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'Europe/Brussels';
  }
};

/** Valt een tijdstip (minuten sinds middernacht) binnen de rustige uren? Werkt ook over middernacht heen. */
function inQuietHours(min: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? min >= from && min < to : min >= from || min < to;
}

/** Alles wat useNotifications() teruggeeft. */
interface Notif {
  settings: NotifySettings;
  permission: Permission; // toestemming van gsm/browser
  /** Meldingen aanzetten (vraagt toestemming als dat nog moet). Geeft de toestemming terug. */
  enable: () => Promise<Permission>;
  disable: () => void;
  setQuiet: (q: Partial<Pick<NotifySettings, 'quietFrom' | 'quietTo' | 'quietOn'>>) => void;
  setDefaultStyle: (s: NotifyStyle) => void;
  styleForBubble: (bubbleId: string) => NotifyStyle;
  setBubbleStyle: (bubbleId: string, s: NotifyStyle) => void;
  /** Stuurt een testmelding met deze stijl. */
  sendTest: (s: NotifyStyle) => Promise<void>;
  /** Speelt alleen het geluid, om te kiezen. */
  preview: (sound: SoundId) => Promise<void>;
}

const Ctx = createContext<Notif | null>(null);

/** Zet dit binnen <DataProvider> (gebeurt in src/app/_layout.tsx). */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { feed, myBubbles, personById } = useData();
  const [settings, setSettings] = useState<NotifySettings>(DEFAULT_SETTINGS);
  const [permission, setPermission] = useState<Permission>('default');
  const [loadedFor, setLoadedFor] = useState<string | null>(null); // voor welke gebruiker de instellingen geladen zijn
  // Momenten waarvoor we al een melding gaven (of die er al waren toen je meldingen aanzette).
  const seen = useRef<Set<string> | null>(null);
  // true = dit toestel krijgt echte pushmeldingen van de server; dan geen lokale meldingen (anders dubbel).
  const [pushActive, setPushActive] = useState(false);

  // Instellingen en "al gezien"-lijst inlezen bij het inloggen / wisselen van account.
  // Instellingen komen van de server; lukt dat niet, dan de laatst bewaarde kopie op het toestel.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fromServer = api<{ settings: Partial<NotifySettings> | null }>('/api/notify-settings')
      .then((r) => r.settings)
      .catch(() => null);
    Promise.all([fromServer, AsyncStorage.getItem(settingsKey(user.id)), AsyncStorage.getItem(seenKey(user.id)), getPermission()]).then(
      ([serverSettings, rawSettings, rawSeen, perm]) => {
        if (cancelled) return;
        const saved = serverSettings ?? (rawSettings ? JSON.parse(rawSettings) : null);
        setSettings(saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS);
        seen.current = rawSeen ? new Set(JSON.parse(rawSeen)) : null; // null = nog nooit gekeken
        setPermission(perm);
        setLoadedFor(user.id);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Kom je terug naar de app (bv. nadat je meldingen toestond in de instellingen van je
  // gsm of browser)? Dan de toestemming opnieuw nakijken.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') getPermission().then(setPermission);
    });
    return () => sub.remove();
  }, []);

  /** Instellingen aanpassen én bewaren. */
  const update = useCallback(
    (fn: (s: NotifySettings) => NotifySettings) => {
      setSettings((s) => {
        const next = fn(s);
        if (user) {
          AsyncStorage.setItem(settingsKey(user.id), JSON.stringify(next)).catch(() => {});
          // Ook naar de server, met je tijdzone: die heeft ze nodig om pushmeldingen te sturen.
          api('/api/notify-settings', { method: 'PUT', body: { settings: { ...next, timezone: timezone() } } }).catch(() => {});
        }
        return next;
      });
    },
    [user],
  );

  // Echte push: zodra meldingen aan staan en toegestaan zijn, het pushtoken van dit toestel
  // bij de server registreren. Op web of in Expo Go is er geen token: dan blijft het lokaal.
  useEffect(() => {
    if (!user || !settings.enabled || permission !== 'granted') return;
    let cancelled = false;
    getPushToken().then(async (token) => {
      if (cancelled || !token) return;
      try {
        await api('/api/push-token', { method: 'PUT', body: { token, platform: Platform.OS } });
        await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
        if (!cancelled) setPushActive(true);
      } catch {
        // Server niet bereikbaar: dan maar lokale meldingen zolang de app open is.
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, settings.enabled, permission]);

  /** De stijl voor een moment van deze persoon: die van de eerste bubbel van jou waar die in zit. */
  const styleForAuthor = useCallback(
    (authorId: string, s: NotifySettings): NotifyStyle => {
      const bubble = myBubbles.find((b) => b.memberIds.includes(authorId));
      return (bubble && s.bubbles[bubble.id]) || s.defaultStyle;
    },
    [myBubbles],
  );

  // De kern: telkens de lijst momenten voor jou verandert, kijken of er nieuwe bij zijn.
  useEffect(() => {
    if (!user || loadedFor !== user.id) return;
    const current = feed.map((m) => m.id);

    // Eerste keer (of net meldingen aangezet): alles wat er nu staat telt als gezien,
    // zodat je niet ineens een hele reeks meldingen krijgt.
    if (seen.current === null) {
      seen.current = new Set(current);
      AsyncStorage.setItem(seenKey(user.id), JSON.stringify(current)).catch(() => {});
      return;
    }

    const fresh = feed.filter((m) => !seen.current!.has(m.id));
    if (fresh.length === 0) return;

    // Onthouden als gezien (en oude, verlopen id's opruimen).
    seen.current = new Set(current);
    AsyncStorage.setItem(seenKey(user.id), JSON.stringify(current)).catch(() => {});

    if (!settings.enabled || permission !== 'granted') return;
    if (pushActive) return; // de server stuurt al een pushmelding
    if (settings.quietOn && inQuietHours(minutesOfDay(Date.now()), settings.quietFrom, settings.quietTo)) return;

    for (const m of fresh) {
      const style = styleForAuthor(m.authorId, settings);
      if (style.silent) continue; // stil: geen melding, wel zichtbaar in de app
      const name = personById(m.authorId)?.username ?? 'Iemand';
      showNotification({
        title: `${name} heeft zin in ${feelingText(feelingsOf(m))}`,
        body: [describeTime(m), m.place].filter(Boolean).join(' · '),
        sound: style.sound,
        color: style.color,
        tag: m.id, // één melding per moment
      });
    }
  }, [feed, user, loadedFor, settings, permission, pushActive, styleForAuthor, personById]);

  const value = useMemo<Notif>(
    () => ({
      settings,
      permission,
      enable: async () => {
        const p = permission === 'granted' ? permission : await requestPermission();
        setPermission(p);
        if (p === 'granted') update((s) => ({ ...s, enabled: true }));
        return p;
      },
      disable: () => update((s) => ({ ...s, enabled: false })),
      setQuiet: (q) => update((s) => ({ ...s, ...q })),
      setDefaultStyle: (st) => update((s) => ({ ...s, defaultStyle: st })),
      styleForBubble: (id) => settings.bubbles[id] ?? settings.defaultStyle,
      setBubbleStyle: (id, st) => update((s) => ({ ...s, bubbles: { ...s.bubbles, [id]: st } })),
      sendTest: async (st) => {
        await showNotification({
          title: 'Moments',
          body: st.silent ? 'Deze bubbel staat op stil.' : 'Zo ziet een melding eruit 👋',
          sound: st.sound,
          color: st.color,
          tag: `test-${Date.now()}`,
        });
      },
      preview: (sound) => playSound(sound),
    }),
    [settings, permission, update],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Haal de meldingsinstellingen en -functies op in een scherm. */
export function useNotifications(): Notif {
  const n = useContext(Ctx);
  if (!n) throw new Error('useNotifications outside NotificationsProvider');
  return n;
}
