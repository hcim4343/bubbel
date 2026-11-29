/**
 * push.js – pushmeldingen versturen via Expo's pushdienst.
 *
 * Als iemand een moment deelt, krijgt elke ontvanger één melding, rekening houdend met
 * de instellingen van die ONTVANGER:
 * - meldingen aan/uit;
 * - rustige uren, in de tijdzone van de ontvanger;
 * - per bubbel van de ontvanger: geluid of "stil". Zit de deler in een bubbel van de
 *   ontvanger, dan geldt die bubbel; anders de standaardinstelling.
 *
 * Het geluid kiezen we via het Android-kanaal ("moments-<geluid>"), dat de app op de gsm
 * aanmaakt (zie src/lib/notify.native.ts). Een kleur per melding kan niet via Expo push.
 *
 * Zet PUSH_DRY_RUN=true om meldingen enkel te loggen in plaats van te versturen (lokaal testen).
 */
import { query } from './db.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Bestandsnaam per geluid (moet overeenkomen met src/lib/sounds.ts in de app). */
const SOUND_FILES = { pling: 'pling.wav', belletje: 'belletje.wav', vogeltje: 'vogeltje.wav', zacht: 'zacht.wav' };

const DEFAULT_SETTINGS = {
  enabled: false,
  quietOn: true,
  quietFrom: 23 * 60,
  quietTo: 8 * 60,
  timezone: 'Europe/Brussels',
  defaultStyle: { sound: 'standaard', silent: false },
  bubbles: {},
};

/** Huidige tijd in minuten sinds middernacht in een tijdzone (bv. "Europe/Brussels"). */
function minutesNowIn(timezone) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
    return Number(parts.hour) * 60 + Number(parts.minute);
  } catch {
    const d = new Date();
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }
}

/** Valt `min` binnen de rustige uren? Werkt ook over middernacht heen (bv. 23:00–08:00). */
function inQuietHours(min, from, to) {
  if (from === to) return false;
  return from < to ? min >= from && min < to : min >= from || min < to;
}

/** "drinks", "drinks & eten", "drinks, eten & film" (zelfde als in de app). */
function feelingText(list) {
  if (list.length <= 1) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}`;
}

/** Leesbare tijd ("Nu", "Nu, tot 18u30", "Vanaf 20u", ...) in de tijdzone van de ontvanger. */
function describeTime(m, timezone) {
  const clock = (ts) => {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(ts))
      .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
    const h = Number(parts.hour);
    const min = Number(parts.minute);
    return min === 0 ? `${h}u` : `${h}u${String(min).padStart(2, '0')}`;
  };
  const endsAtMidnight = clock(m.end) === '0u';
  if (m.mode === 'now') return endsAtMidnight ? 'Nu' : `Nu, tot ${clock(m.end)}`;
  if (m.mode === 'from') return `Vanaf ${clock(m.start)}`;
  return `Vrij tussen ${clock(m.start)} en ${clock(m.end)}`;
}

/**
 * Stuurt meldingen voor een nieuw moment naar alle ontvangers.
 * - `moment`: { id, authorId, data } zoals opgeslagen
 * - `author`: { id, username }
 * - `recipientIds`: wie het moment krijgt
 * Fouten worden gelogd maar laten het delen nooit mislukken.
 */
export async function notifyNewMoment(moment, author, recipientIds) {
  if (recipientIds.length === 0) return;
  try {
    const [{ rows: tokens }, { rows: settingsRows }, { rows: bubbleRows }] = await Promise.all([
      query('SELECT token, user_id FROM push_tokens WHERE user_id = ANY($1)', [recipientIds]),
      query('SELECT user_id, settings FROM notify_settings WHERE user_id = ANY($1)', [recipientIds]),
      query('SELECT id, owner_id, member_ids FROM bubbles WHERE owner_id = ANY($1)', [recipientIds]),
    ]);
    const settingsOf = Object.fromEntries(settingsRows.map((r) => [r.user_id, { ...DEFAULT_SETTINGS, ...r.settings }]));

    const messages = [];
    for (const { token, user_id: uid } of tokens) {
      const s = settingsOf[uid] ?? DEFAULT_SETTINGS;
      if (!s.enabled) continue;
      if (s.quietOn && inQuietHours(minutesNowIn(s.timezone), s.quietFrom, s.quietTo)) continue;

      // Stijl: de eerste bubbel van de ontvanger waar de deler in zit, anders de standaard.
      const bubble = bubbleRows.find((b) => b.owner_id === uid && b.member_ids.includes(author.id));
      const style = (bubble && s.bubbles?.[bubble.id]) || s.defaultStyle || DEFAULT_SETTINGS.defaultStyle;
      if (style.silent) continue;
      const sound = SOUND_FILES[style.sound] ? style.sound : 'standaard';

      const d = moment.data;
      messages.push({
        to: token,
        title: `${author.username} heeft zin in ${feelingText(d.feelings ?? [])}`,
        body: [describeTime(d, s.timezone), d.place].filter(Boolean).join(' · '),
        channelId: `moments-${sound}`, // Android: kanaal met het gekozen geluid
        sound: SOUND_FILES[sound] ?? 'default', // iOS
        priority: 'high',
        data: { momentId: moment.id },
      });
    }
    await sendPush(messages);
  } catch (e) {
    console.error('Pushmeldingen versturen mislukt:', e);
  }
}

/** Verstuurt berichten naar Expo, in pakketjes van max. 100. Ongeldige tokens worden verwijderd. */
async function sendPush(messages) {
  if (messages.length === 0) return;
  if (process.env.PUSH_DRY_RUN === 'true') {
    console.log('[PUSH_DRY_RUN] zou versturen:', JSON.stringify(messages, null, 2));
    return;
  }
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json', 'accept-encoding': 'gzip, deflate' },
      body: JSON.stringify(batch),
    });
    const json = await res.json().catch(() => ({}));
    // Elk "ticket" hoort bij het bericht op dezelfde plek. Een toestel dat niet meer
    // geregistreerd is, halen we uit de lijst zodat we er niet blijven naar sturen.
    (json.data ?? []).forEach((ticket, j) => {
      if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
        query('DELETE FROM push_tokens WHERE token = $1', [batch[j].to]).catch(() => {});
      }
    });
    if (!res.ok) console.error('Expo push antwoordde', res.status, json);
  }
}
