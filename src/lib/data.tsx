/**
 * data.tsx – vrienden, bubbels en momenten.
 *
 * - VRIENDEN worden alleen via een uitnodigingslink (invite link) gemaakt. Iedereen heeft
 *   een eigen link; wie die opent en accepteert, wordt wederzijds vriend. Er is bewust
 *   geen zoekfunctie op naam of nummer.
 * - Een BUBBEL is een groepje van je vrienden dat je zelf samenstelt en een naam geeft
 *   (bv. "Close friends" of "Sportmaatjes"). Alleen jij ziet je eigen bubbels.
 * - Een MOMENT is iets waar je zin in hebt, met een tijdvak, gedeeld met één of meer
 *   van je bubbels. Je kunt per keer mensen uitvinken: die krijgen het moment niet.
 * - Je kunt meerdere momenten tegelijk delen (bv. nu koffie én vanavond film), en
 *   een moment kan meerdere gevoelens hebben (bv. drinks & eten).
 * - Verlopen momenten (einde voorbij) worden automatisch verwijderd: er is geen geschiedenis.
 *
 * Net als de accounts wordt alles voorlopig LOKAAL bewaard (zie auth.tsx). Omdat alle
 * accounts op hetzelfde toestel in dezelfde opslag zitten, kun je alles testen door met
 * twee accounts om beurten in te loggen. Later vervangen we de functies hieronder door
 * calls naar een echte server.
 *
 * Gebruik in een scherm:
 *   const { feed, friends, myBubbles, shareMoment } = useData();
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { findUserByInviteCode, listUsers, useAuth, User } from './auth';
import type { TimeMode } from './time';

/** Een vriendschap tussen twee mensen (werkt in beide richtingen). */
export interface Friendship {
  a: string; // id van de ene persoon
  b: string; // id van de andere persoon
  createdAt: number;
}

/** Een groepje vrienden dat jij samenstelt. */
export interface Bubble {
  id: string;
  ownerId: string; // wie de bubbel gemaakt heeft (alleen die ziet hem)
  name: string;
  memberIds: string[]; // id's van de vrienden in de bubbel
  createdAt: number;
}

/** Iets waar je zin in hebt, gedeeld met bubbels. */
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
  bubbleIds: string[]; // met welke bubbels het gedeeld is
  excludedIds?: string[]; // mensen uit die bubbels die het moment NIET krijgen
  // Emoji-reacties van vrienden: max. één per persoon. Alleen de deler ziet ze allemaal;
  // elke vriend ziet enkel zijn eigen reactie.
  reactions?: Reaction[];
  createdAt: number;
}

/** Eén emoji-reactie op een moment. */
export interface Reaction {
  userId: string; // wie reageerde
  emoji: string; // bv. "🙌"
  at: number; // wanneer
}

// Sleutels in de lokale opslag.
const FRIENDS_KEY = 'moments.friends.v1';
const BUBBLES_KEY = 'moments.bubbles.v1';
const MOMENTS_KEY = 'moments.moments.v1';
// Uitnodiging die iemand opende terwijl hij nog niet ingelogd was (wordt na inloggen getoond).
export const PENDING_INVITE_KEY = 'moments.pendingInvite.v1';

/** Leest een lijst uit de lokale opslag (lege lijst als er niets is of lezen mislukt). */
async function readList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Alles wat we in één keer uit de opslag lezen. */
interface Snapshot {
  people: User[];
  friendships: Friendship[];
  bubbles: Bubble[];
  moments: Moment[]; // enkel actieve momenten
  at: number; // tijdstip van het lezen
}

/** Leest alles in, en verwijdert meteen verlopen momenten. */
async function loadSnapshot(): Promise<Snapshot> {
  const [people, friendships, bubbles, all] = await Promise.all([
    listUsers(),
    readList<Friendship>(FRIENDS_KEY),
    readList<Bubble>(BUBBLES_KEY),
    readList<Moment>(MOMENTS_KEY),
  ]);
  const at = Date.now();
  const moments = all.filter((m) => m.end > at);
  // Verlopen momenten echt verwijderen: Moments bewaart geen geschiedenis.
  if (moments.length !== all.length) await AsyncStorage.setItem(MOMENTS_KEY, JSON.stringify(moments));
  return { people, friendships, bubbles, moments, at };
}

/** Resultaat van een uitnodiging accepteren. */
export type InviteResult = 'added' | 'already' | 'self' | 'invalid';

/** Alles wat useData() teruggeeft. */
interface Data {
  friends: User[]; // jouw vrienden, alfabetisch
  personById: (id: string) => User | undefined;
  myBubbles: Bubble[]; // bubbels die jij gemaakt hebt
  feed: Moment[]; // actieve momenten van anderen die met jou gedeeld zijn, vroegste eerst
  myMoments: Moment[]; // jouw actieve momenten (kan er meer dan één zijn), vroegste eerst
  now: number; // huidige tijd; wordt elke 30 seconden bijgewerkt zodat momenten vanzelf verdwijnen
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
}

const Ctx = createContext<Data | null>(null);

/** Zet dit binnen <AuthProvider> (gebeurt in src/app/_layout.tsx). */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [people, setPeople] = useState<User[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [moments, setMoments] = useState<Moment[]>([]);
  // De functie tussen () => ... wordt maar één keer uitgevoerd, bij het eerste tekenen.
  const [now, setNow] = useState(() => Date.now());

  /** Zet ingelezen gegevens in de state, zodat de schermen bijwerken. */
  const apply = useCallback((s: Snapshot) => {
    setPeople(s.people);
    setFriendships(s.friendships);
    setBubbles(s.bubbles);
    setMoments(s.moments);
    setNow(s.at);
  }, []);

  /** Leest alles opnieuw in (bv. bij "naar beneden vegen"). */
  const reload = useCallback(async () => apply(await loadSnapshot()), [apply]);

  // Inlezen bij het opstarten en telkens als er iemand anders inlogt.
  // `cancelled` voorkomt dat een trage, oude lezing de gegevens van een nieuwe gebruiker overschrijft.
  useEffect(() => {
    let cancelled = false;
    loadSnapshot().then((s) => {
      if (!cancelled) apply(s);
    });
    return () => {
      cancelled = true;
    };
  }, [apply, user?.id]);

  // Elke 30 seconden de klok bijwerken, zodat verlopen momenten van het scherm verdwijnen.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const data = useMemo<Data>(() => {
    const me = user?.id ?? '';
    const active = moments.filter((m) => m.end > now);
    const personById = (id: string) => people.find((p) => p.id === id);

    // Id's van mijn vrienden: de "andere kant" van elke vriendschap waar ik in zit.
    const friendIds = new Set(
      friendships.filter((f) => f.a === me || f.b === me).map((f) => (f.a === me ? f.b : f.a)),
    );
    // Id's van alle bubbels (van anderen) waar ik in zit.
    const bubblesWithMe = new Set(bubbles.filter((b) => b.memberIds.includes(me)).map((b) => b.id));

    /** Schrijft een nieuwe lijst weg en werkt het scherm bij. */
    const writeFriends = async (next: Friendship[]) => {
      await AsyncStorage.setItem(FRIENDS_KEY, JSON.stringify(next));
      setFriendships(next);
    };
    const writeBubbles = async (next: Bubble[]) => {
      await AsyncStorage.setItem(BUBBLES_KEY, JSON.stringify(next));
      setBubbles(next);
    };
    const writeMoments = async (next: Moment[]) => {
      await AsyncStorage.setItem(MOMENTS_KEY, JSON.stringify(next));
      setMoments(next);
    };

    return {
      friends: [...friendIds]
        .map(personById)
        .filter((p): p is User => !!p)
        .sort((x, y) => x.username.localeCompare(y.username)),
      personById,
      // Mijn bubbels, met enkel leden die (nog) mijn vriend zijn.
      myBubbles: bubbles
        .filter((b) => b.ownerId === me)
        .map((b) => ({ ...b, memberIds: b.memberIds.filter((id) => friendIds.has(id)) }))
        .sort((a, b) => a.createdAt - b.createdAt),
      // Zichtbaar voor mij: niet van mezelf, gedeeld met een bubbel waar ik in zit,
      // en ik ben niet uitgevinkt, en de deler is (nog) mijn vriend.
      feed: active
        .filter(
          (m) =>
            m.authorId !== me &&
            friendIds.has(m.authorId) &&
            m.bubbleIds.some((id) => bubblesWithMe.has(id)) &&
            !(m.excludedIds ?? []).includes(me),
        )
        .sort((a, b) => a.start - b.start),
      myMoments: active.filter((m) => m.authorId === me).sort((a, b) => a.start - b.start),
      now,
      reload,

      acceptInvite: async (code) => {
        const inviter = await findUserByInviteCode(code);
        if (!inviter) return 'invalid';
        if (inviter.id === me) return 'self';
        // Altijd de laatste versie inlezen, zodat we niets van een ander account overschrijven.
        const all = await readList<Friendship>(FRIENDS_KEY);
        const exists = all.some((f) => (f.a === me && f.b === inviter.id) || (f.a === inviter.id && f.b === me));
        if (exists) return 'already';
        await writeFriends([...all, { a: inviter.id, b: me, createdAt: Date.now() }]);
        setPeople(await listUsers()); // zodat de nieuwe vriend meteen met naam verschijnt
        return 'added';
      },

      removeFriend: async (id) => {
        const all = await readList<Friendship>(FRIENDS_KEY);
        await writeFriends(all.filter((f) => !((f.a === me && f.b === id) || (f.a === id && f.b === me))));
        // De ex-vriend uit al mijn bubbels halen.
        const bs = await readList<Bubble>(BUBBLES_KEY);
        await writeBubbles(bs.map((b) => (b.ownerId === me ? { ...b, memberIds: b.memberIds.filter((m) => m !== id) } : b)));
      },

      saveBubble: async ({ id, name, memberIds }) => {
        const all = await readList<Bubble>(BUBBLES_KEY);
        // Alleen vrienden kunnen in een bubbel; dubbels en jezelf worden eruit gehaald.
        const clean = { name: name.trim(), memberIds: [...new Set(memberIds)].filter((m) => m !== me && friendIds.has(m)) };
        const next = id
          ? all.map((b) => (b.id === id && b.ownerId === me ? { ...b, ...clean } : b))
          : [...all, { id: Crypto.randomUUID(), ownerId: me, createdAt: Date.now(), ...clean }];
        await writeBubbles(next);
      },

      deleteBubble: async (id) => {
        const all = await readList<Bubble>(BUBBLES_KEY);
        await writeBubbles(all.filter((b) => !(b.id === id && b.ownerId === me)));
        // De bubbel ook uit je eigen moment halen.
        const ms = await readList<Moment>(MOMENTS_KEY);
        await writeMoments(ms.map((m) => (m.authorId === me ? { ...m, bubbleIds: m.bubbleIds.filter((b) => b !== id) } : m)));
      },

      shareMoment: async (m) => {
        const all = await readList<Moment>(MOMENTS_KEY);
        // Gewoon toevoegen: je kunt meerdere momenten tegelijk hebben.
        await writeMoments([...all, { ...m, id: Crypto.randomUUID(), authorId: me, createdAt: Date.now() }]);
      },

      endMyMoment: async (id) => {
        const all = await readList<Moment>(MOMENTS_KEY);
        // Alleen dat ene moment weghalen, en alleen als het van jou is.
        await writeMoments(all.filter((x) => !(x.id === id && x.authorId === me)));
      },

      react: async (momentId, emoji) => {
        const all = await readList<Moment>(MOMENTS_KEY);
        await writeMoments(
          all.map((m) => {
            if (m.id !== momentId || m.authorId === me) return m; // niet op je eigen moment reageren
            // Je vorige reactie weghalen en (als er een emoji is) de nieuwe toevoegen.
            const others = (m.reactions ?? []).filter((r) => r.userId !== me);
            return { ...m, reactions: emoji ? [...others, { userId: me, emoji, at: Date.now() }] : others };
          }),
        );
      },

      myReactionTo: (m) => m.reactions?.find((r) => r.userId === me)?.emoji,
    };
  }, [user?.id, people, friendships, bubbles, moments, now, reload]);

  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

/** Haal vrienden, bubbels, momenten en de bijhorende functies op in een scherm. */
export function useData(): Data {
  const d = useContext(Ctx);
  if (!d) throw new Error('useData outside DataProvider');
  return d;
}
