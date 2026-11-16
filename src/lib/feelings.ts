/**
 * feelings.ts – de standaard "gevoelens" of activiteiten waaruit je kiest bij het delen.
 * Dit is een vertrekpunt: vrije tekst ("iets anders") kan altijd.
 */

export interface Feeling {
  label: string; // wat er in de app staat, bv. "drinks"
  emoji: string;
  // Voorbeeldtekst in het veld "extra info" bij dit gevoel, om op weg te helpen.
  noteHint: string;
}

export const FEELINGS: Feeling[] = [
  { label: 'drinks', emoji: '🍻', noteHint: 'bv. eentje op een terras, wie heeft er dorst?' },
  { label: 'koffie', emoji: '☕', noteHint: 'bv. even bijpraten, ik trakteer' },
  { label: 'wandeling', emoji: '🚶', noteHint: 'bv. rondje park, een uurtje' },
  { label: 'need a talk', emoji: '💬', noteHint: 'bv. ik zit met iets en wil erover praten' },
  { label: 'eten', emoji: '🍝', noteHint: 'bv. ik kook, schuif aan' },
  { label: 'film', emoji: '🎬', noteHint: 'bv. de nieuwe van Nolan, in de cinema' },
  { label: 'sporten', emoji: '🏃', noteHint: 'bv. 5 km lopen, rustig tempo' },
  { label: 'spelletje', emoji: '🎲', noteHint: 'bv. Catan, nog 2 spelers nodig' },
];

/**
 * Emoji's waarmee vrienden op een moment kunnen reageren.
 * Alleen wie het moment deelde, ziet de reacties (en van wie ze komen).
 */
export const REACTIONS = ['🙌', '❤️', '🤗', '😂', '🔥', '😢'];

/** Standaard voorbeeldtekst voor "extra info" bij vrije tekst. */
export const DEFAULT_NOTE_HINT = 'bv. wat je precies wilt doen, of waarom';

/** Emoji bij een gevoel; voor vrije tekst een zonnetje. */
export function emojiFor(label: string): string {
  return FEELINGS.find((f) => f.label === label.trim().toLowerCase())?.emoji ?? '☀️';
}

/**
 * De gevoelens van een moment als lijst. Een moment kan er meerdere hebben
 * (`feelings`); oudere momenten hadden er maar één (`feeling`).
 */
export function feelingsOf(m: { feelings?: string[]; feeling?: string }): string[] {
  return m.feelings?.length ? m.feelings : m.feeling ? [m.feeling] : [];
}

/** Leesbare opsomming: "drinks", "drinks & eten", "drinks, eten & film". */
export function feelingText(list: string[]): string {
  if (list.length <= 1) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}`;
}

/** Emoji's bij een lijst gevoelens (max. 3, anders wordt het te druk). */
export function emojisFor(list: string[]): string {
  return list.slice(0, 3).map(emojiFor).join('');
}

/** Voorbeeldtekst voor het veld "extra info", passend bij het gekozen gevoel. */
export function noteHintFor(label: string | null): string {
  return FEELINGS.find((f) => f.label === label)?.noteHint ?? DEFAULT_NOTE_HINT;
}
