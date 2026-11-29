/**
 * validation.js – dezelfde invoerregels als in de app (src/lib/validation.ts), maar dan
 * op de server. De server mag de app nooit blind vertrouwen.
 */

export const normalizeUsername = (raw) => String(raw ?? '').trim().toLowerCase();

export function validateUsername(raw) {
  const u = normalizeUsername(raw);
  if (!u) return 'Kies een gebruikersnaam.';
  if (u.length < 3) return 'Minstens 3 tekens.';
  if (u.length > 20) return 'Maximaal 20 tekens.';
  if (!/^[a-z0-9._]+$/.test(u)) return 'Alleen kleine letters, cijfers, punt en _.';
  return null;
}

export function validatePassword(pw) {
  if (!pw) return 'Kies een wachtwoord.';
  if (String(pw).length < 8) return 'Minstens 8 tekens.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Gebruik minstens één letter en één cijfer.';
  return null;
}

/** "0470 12 34 56" → "+32470123456", "0032…" → "+32…". */
export function normalizePhone(raw) {
  let p = String(raw ?? '').replace(/[\s\-./()]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  else if (p.startsWith('0')) p = '+32' + p.slice(1);
  return p;
}

export function validatePhone(raw) {
  if (!String(raw ?? '').trim()) return 'Vul je gsm-nummer in.';
  if (!/^\+\d{8,15}$/.test(normalizePhone(raw))) return 'Geen geldig gsm-nummer.';
  return null;
}
