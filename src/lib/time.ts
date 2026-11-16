/**
 * time.ts – hulpfuncties voor het tijdvak van een moment.
 *
 * Een moment is altijd voor vandaag en heeft een begin en een einde (in milliseconden).
 * Er zijn drie soorten tijdvak:
 * - 'now'     "Nu, tot 18u": begint meteen, jij kiest tot wanneer
 * - 'from'    "Vanaf 20u": loopt tot middernacht
 * - 'between' "Tussen 14u en 18u"
 */

export type TimeMode = 'now' | 'from' | 'between';

const HOUR = 60 * 60 * 1000; // één uur in milliseconden

/** Middernacht van vandaag (begin van de dag), als tijdstip in milliseconden. */
export function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "14u" of "14u30" voor een tijdstip. Middernacht schrijven we als "24u". */
export function clock(ts: number): string {
  const d = new Date(ts);
  if (ts === startOfToday() + 24 * HOUR) return '24u';
  const m = d.getMinutes();
  return m === 0 ? `${d.getHours()}u` : `${d.getHours()}u${String(m).padStart(2, '0')}`;
}

const MINUTE = 60 * 1000; // één minuut in milliseconden

/** Minuten sinds middernacht voor een tijdstip, bv. 14u30 → 870. */
export function minutesOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

/** Rondt minuten af naar boven op een veelvoud van `step`, bv. roundUp(872, 15) = 885 (14u45). */
export function roundUp(minutes: number, step: number): number {
  return Math.ceil(minutes / step) * step;
}

/**
 * Berekent begin en einde van een moment.
 * `fromMin` en `toMin` zijn tijden van vandaag in minuten sinds middernacht
 * (bv. 870 = 14u30), zoals gekozen met het draaiwieltje.
 * - 'now':     begint nu, eindigt om `toMin`; is `toMin` null (geen eindtijd gekozen),
 *              dan loopt het moment tot middernacht
 * - 'from':    begint om `fromMin`, loopt tot middernacht
 * - 'between': van `fromMin` tot `toMin`
 */
export function buildTimes(mode: TimeMode, fromMin: number, toMin: number | null): { start: number; end: number } {
  const today = startOfToday();
  const midnight = today + 24 * HOUR;
  if (mode === 'now') return { start: Date.now(), end: toMin === null ? midnight : today + toMin * MINUTE };
  if (mode === 'from') return { start: today + fromMin * MINUTE, end: midnight };
  return { start: today + fromMin * MINUTE, end: today + (toMin ?? 24 * 60) * MINUTE };
}

/** Eindigt het moment om middernacht (= er werd geen eindtijd gekozen)? */
function endsAtMidnight(end: number): boolean {
  const d = new Date(end);
  return d.getHours() === 0 && d.getMinutes() === 0;
}

/** Leesbare zin voor het tijdvak, bv. "Nu", "Nu, tot 18u30", "Vanaf 20u", "Vrij tussen 14u en 18u". */
export function describeTime(m: { mode: TimeMode; start: number; end: number }): string {
  switch (m.mode) {
    case 'now':
      // Zonder gekozen eindtijd gewoon "Nu".
      return endsAtMidnight(m.end) ? 'Nu' : `Nu, tot ${clock(m.end)}`;
    case 'from':
      return `Vanaf ${clock(m.start)}`;
    case 'between':
      return `Vrij tussen ${clock(m.start)} en ${clock(m.end)}`;
  }
}

/** Is het moment al begonnen? (Dan tonen we het als "nu vrij".) */
export function hasStarted(m: { start: number }, now = Date.now()): boolean {
  return m.start <= now;
}
