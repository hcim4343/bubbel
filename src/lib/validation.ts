/**
 * validation.ts – de regels voor de invoervelden.
 *
 * Elke `validate...`-functie geeft `null` terug als de invoer goed is,
 * of een foutmelding (in het Nederlands) die we onder het veld tonen.
 * Elke `normalize...`-functie zet invoer om naar de vorm waarin we ze opslaan.
 *
 * Gebruikt door: account aanmaken (register.tsx), account wijzigen (EditAccount.tsx)
 * en de accountlogica (auth.tsx).
 */

/**
 * Korte uitleg van de gebruikersnaamregels, getoond als hint onder het veld.
 * De gebruikersnaam is een weergavenaam: hij hoeft niet uniek te zijn.
 */
export const USERNAME_RULE = '3–20 tekens: kleine letters, cijfers, . of _';

/** Gebruikersnaam opslaan zonder spaties rondom en in kleine letters ("Lotte " → "lotte"). */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Controleert de gebruikersnaam: 3–20 tekens, enkel a-z, 0-9, punt en underscore. */
export function validateUsername(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (!u) return 'Kies een gebruikersnaam.';
  if (u.length < 3) return 'Minstens 3 tekens.';
  if (u.length > 20) return 'Maximaal 20 tekens.';
  if (!/^[a-z0-9._]+$/.test(u)) return 'Alleen kleine letters, cijfers, punt en _.';
  return null;
}

/** Controleert het wachtwoord: minstens 8 tekens, met minstens één letter en één cijfer. */
export function validatePassword(pw: string): string | null {
  if (!pw) return 'Kies een wachtwoord.';
  if (pw.length < 8) return 'Minstens 8 tekens.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Gebruik minstens één letter en één cijfer.';
  return null;
}

/**
 * Zet een gsm-nummer om naar internationaal formaat.
 * - Spaties, streepjes, punten, slashes en haakjes worden weggehaald.
 * - "0470 12 34 56" (Belgisch lokaal) wordt "+32470123456".
 * - "0032470…" wordt "+32470…".
 * - Een nummer dat al met + begint, blijft zoals het is.
 */
export function normalizePhone(raw: string): string {
  let p = raw.replace(/[\s\-./()]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  else if (p.startsWith('0')) p = '+32' + p.slice(1);
  return p;
}

/** Controleert het gsm-nummer: na het omzetten een + gevolgd door 8 tot 15 cijfers. */
export function validatePhone(raw: string): string | null {
  if (!raw.trim()) return 'Vul je gsm-nummer in.';
  const p = normalizePhone(raw);
  if (!/^\+\d{8,15}$/.test(p)) return 'Geen geldig gsm-nummer.';
  return null;
}
