/**
 * data.tsx – vrienden, bubbels en momenten.
 *
 * - VRIENDEN worden alleen via een uitnodigingslink (invite link) of -code gemaakt. Wie die
 *   opent en accepteert, wordt wederzijds vriend. Er is bewust geen zoekfunctie op naam of nummer.
 * - Een BUBBEL is een groepje van je vrienden dat je zelf samenstelt en een naam geeft
 *   (bv. "Close friends" of "Sportmaatjes"). Alleen jij ziet je eigen bubbels.
 * - Een MOMENT is iets waar je zin in hebt, met een tijdvak, gedeeld met bubbels en/of
 *   losse vrienden. Je kunt per keer mensen uitvinken: die krijgen het moment niet.
 * - Je kunt meerdere momenten tegelijk delen, en een moment kan meerdere gevoelens hebben.
 * - Verlopen momenten worden automatisch verwijderd: er is geen geschiedenis.
 *
 * Alles staat op de Moments-server (zie de map server/). De app vraagt elke 15 seconden
 * de laatste stand op (/api/state); acties zoals delen of reageren gaan meteen naar de
 * server, waarna we opnieuw inlezen. De server beslist wie wat mag zien: je krijgt enkel
 * je eigen bubbels, de momenten die echt met jou gedeeld zijn, en van andermans momenten
 * enkel je eigen reactie.
 *
 * Gebruik in een scherm:
 *   const { feed, friends, myBubbles, shareMoment } = useData();
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth, User } from './auth';
import type { TimeMode } from './time';

/** Een groepje vrienden dat jij samenstelt. */
export interface Bubble {
  id: string;
  ownerId: string; // wie de bubbel gemaakt heeft (alleen die ziet hem)
  name: string;
  memberIds: string[]; // id's van de vrienden in de bubbel
  createdAt: number;
}

/** Iets waar je zin in hebt, gedeeld met bubbels en/of losse vrienden. */
export interface Moment {
  id: string;
  authorId: string; // wie het moment deelt
  feelings: string[]; // waar je zin in hebt, één of meer, bv. ["drinks", "eten"] of vrije tekst
  feeling?: string; // (oud formaat: één gevoel) – gebruik feelingsOf() uit feelings.ts om te lezen
  mode: TimeMode; // soort tijdvak (zie time.ts)
  start: number; // begin, in milliseconden
  end: number; // einde: daarna verdwijnt het moment
  place?: string; // optioneel, altijd vrije tekst ("in de buurt van het station"), nooit GPS
  note?: string; // optioneel: extra uitleg, bv. bij "need a talk" waarover je wilt praten
  // De velden hieronder krijg je alleen voor je EIGEN momenten (de server stuurt ze niet naar anderen):
  bubbleIds?: string[]; // met welke bubbels het gedeeld is
  friendIds?: string[]; // met welke losse vrienden het (ook) gedeeld is
  excludedIds?: string[]; // mensen uit die bubbels die het moment NIET krijgen
  spots?: number; // voor hoeveel mensen; elke vriend die op Bel/WhatsApp tikt telt een plek af
  contacts?: Contact[]; // wie op Bel of WhatsApp tikte (max. één keer per persoon)
  // Emoji-reacties: bij je eigen moment alle reacties, bij dat van een ander enkel de jouwe.
  reactions?: Reaction[];
  createdAt: number;
}

/** Iemand die via Bel of WhatsApp contact opnam over een moment. */
export interface Contact {
  userId: string; // wie tikte
  via: 'call' | 'whatsapp'; // op welke knop
  at: number; // wanneer
}

/** Hoeveel plekken er nog over zijn (nooit minder dan 0), of null als er geen aantal gekozen is. */
export function spotsLeft(m: Moment): number | null {
  if (!m.spots) return null;
  return Math.max(0, m.spots - (m.contacts?.length ?? 0));
}

/** Eén emoji-reactie op een moment. */
export interface Reaction {
  userId: string; // wie reageerde
  emoji: string; // bv. "🙌"
  at: number; // wanneer
}

// Uitnodiging die iemand opende terwijl hij nog niet ingelogd was (wordt na inloggen getoond).
export const PENDING_INVITE_KEY = 'moments.pendingInvite.v1';

/** Wat de server terugstuurt op /api/state. */
interface ServerState {
  friends: User[];
  bubbles: Bubble[];
  feed: Moment[];
  myMoments: Moment[];
}

const EMPTY: ServerState = { friends: [], bubbles: [], feed: [], myMoments: [] };

/** Resultaat van een uitnodiging accepteren. */
export type InviteResult = 'added' | 'already' | 'self' | 'invalid';

/** Alles wat useData() teruggeeft. */
interface Data {
  friends: User[]; // jouw vrienden, alfabetisch
  personById: (id: string) => User | undefined;
  myBubbles: Bubble[]; // bubbels die jij gemaakt hebt
  feed: Moment[]; // actieve momenten van anderen die met jou gedeeld zijn, vroegste eerst
  myMoments: Moment[]; // jouw actieve momenten (kan er meer dan één zijn), vroegste eerst
  now: number; // huidige tijd; wordt bij elke verversing bijgewerkt zodat momenten vanzelf verdwijnen
  /** Opnieuw inlezen (bv. bij "naar beneden vegen" of als je terug naar een scherm gaat). */
  reload: () => Promise<void>;
  /** Uitnodiging accepteren: jij en de uitnodiger worden vrienden. */
  acceptInvite: (code: string) => Promise<InviteResult>;
  /** Vriendschap beëindigen; die persoon verdwijnt ook uit al je bubbels. */
  removeFriend: (id: string) => Promise<void>;
  /** Bubbel maken (zonder `id`) of aanpassen (met `id`). */
  saveBubble: (b: { id?: string; name: string; memberIds: string[] }) => Promise<void>;
  deleteBubble: (id: string) => Promise<void>;
  /** Moment delen. Je andere momenten blijven gewoon staan. */
  shareMoment: (m: Omit<Moment, 'id' | 'authorId' | 'createdAt'>) => Promise<void>;
  /** Eén van je eigen momenten vroeger afsluiten ("geregeld"). */
  endMyMoment: (id: string) => Promise<void>;
  /** Met een emoji reageren op het moment van een vriend; `null` haalt je reactie weg. */
  react: (momentId: string, emoji: string | null) => Promise<void>;
  /** Jouw eigen reactie op een moment (of undefined als je niet reageerde). */
  myReactionTo: (m: Moment) => string | undefined;
  /** Bijhouden dat je op Bel of WhatsApp tikte bij het moment van een vriend (telt een plek af). */
  recordContact: (momentId: string, via: Contact['via']) => Promise<void>;
}

const Ctx = createContext<Data | null>(null);

/** Zet dit binnen <AuthProvider> (gebeurt in src/app/_layout.tsx). */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<ServerState>(EMPTY);
  // De functie tussen () => ... wordt maar één keer uitgevoerd, bij het eerste tekenen.
  const [now, setNow] = useState(() => Date.now());

  /** Haalt de laatste stand op bij de server. Lukt het niet (bv. geen internet), dan null. */
  const fetchState = useCallback(async (): Promise<ServerState | null> => {
    try {
      return await api<ServerState>('/api/state');
    } catch {
      return null;
    }
  }, []);

  const reload = useCallback(async () => {
    const s = await fetchState();
    if (s) setState(s);
    setNow(Date.now());
  }, [fetchState]);

  // Inlezen bij het inloggen / wisselen van account, en daarna elke 15 seconden.
  // `cancelled` voorkomt dat een trage, oude lezing de gegevens van een nieuwe gebruiker overschrijft.
  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      (user ? fetchState() : Promise.resolve(EMPTY)).then((s) => {
        if (cancelled) return;
        if (s) setState(s);
        setNow(Date.now());
      });
    refresh();
    const timer = user ? setInterval(refresh, 15_000) : null;
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [user, fetchState]);

  const data = useMemo<Data>(() => {
    const me = user?.id ?? '';
    // Verlopen momenten meteen verbergen, ook tussen twee verversingen in.
    const active = (list: Moment[]) => list.filter((m) => m.end > now);
    const people = user ? [user, ...state.friends] : state.friends;

    /** Een actie naar de server sturen en daarna opnieuw inlezen. */
    const act = async (path: string, method: string, body?: unknown) => {
      await api(path, { method, body });
      await reload();
    };

    return {
      friends: [...state.friends].sort((x, y) => x.username.localeCompare(y.username)),
      personById: (id) => people.find((p) => p.id === id),
      myBubbles: state.bubbles,
      feed: active(state.feed).sort((a, b) => a.start - b.start),
      myMoments: active(state.myMoments).sort((a, b) => a.start - b.start),
      now,
      reload,

      acceptInvite: async (code) => {
        try {
          const { result } = await api<{ result: InviteResult }>(`/api/invites/${encodeURIComponent(code)}/accept`, {
            method: 'POST',
          });
          await reload();
          return result;
        } catch {
          return 'invalid';
        }
      },

      removeFriend: (id) => act(`/api/friends/${id}`, 'DELETE'),

      saveBubble: ({ id, name, memberIds }) =>
        id ? act(`/api/bubbles/${id}`, 'PUT', { name, memberIds }) : act('/api/bubbles', 'POST', { name, memberIds }),

      deleteBubble: (id) => act(`/api/bubbles/${id}`, 'DELETE'),

      shareMoment: (m) => act('/api/moments', 'POST', m),

      endMyMoment: (id) => act(`/api/moments/${id}`, 'DELETE'),

      react: (momentId, emoji) => act(`/api/moments/${momentId}/react`, 'POST', { emoji }),

      myReactionTo: (m) => m.reactions?.find((r) => r.userId === me)?.emoji,

      recordContact: (momentId, via) => act(`/api/moments/${momentId}/contact`, 'POST', { via }),
    };
  }, [user, state, now, reload]);

  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

/** Haal vrienden, bubbels, momenten en de bijhorende functies op in een scherm. */
export function useData(): Data {
  const d = useContext(Ctx);
  if (!d) throw new Error('useData outside DataProvider');
  return d;
}
