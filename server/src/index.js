/**
 * index.js – de Moments-server (Express).
 *
 * Alles wat de app vroeger op het toestel bewaarde, staat nu hier in de database:
 * accounts, vrienden, bubbels, momenten, reacties en meldingsinstellingen. Zo zien
 * vrienden op verschillende gsm's elkaars momenten, en kan de server pushmeldingen sturen.
 *
 * Inloggen geeft een "token" (JWT). De app stuurt die mee in elke vraag:
 *   Authorization: Bearer <token>
 *
 * Instellingen (omgevingsvariabelen):
 * - PORT          poort (Railway vult die zelf in; lokaal 3000)
 * - DATABASE_URL  Postgres-verbinding (zonder: lokale PGlite-database, zie db.js)
 * - JWT_SECRET    geheime sleutel om tokens te ondertekenen (verplicht in productie!)
 * - PUSH_DRY_RUN  "true" = meldingen enkel loggen, niet versturen
 */
import bcrypt from 'bcryptjs';
import cors from 'cors';
import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { connect, query } from './db.js';
import { notifyNewMoment } from './push.js';
import { normalizePhone, normalizeUsername, validatePassword, validatePhone, validateUsername } from './validation.js';

const PORT = Number(process.env.PORT ?? 3000);
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-only-secret-niet-gebruiken-in-productie';
if (!process.env.JWT_SECRET) console.warn('⚠️  JWT_SECRET is niet ingesteld: gebruik dit alleen lokaal.');

const app = express();
app.use(cors()); // de app (web) mag vanaf elk domein vragen stellen; we gebruiken tokens, geen cookies
app.use(express.json({ limit: '50kb' }));

// ---------------------------------------------------------------------------
// Hulpfuncties
// ---------------------------------------------------------------------------

const newId = () => crypto.randomUUID();
const newInviteCode = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12);
const now = () => Date.now();

/** Fout die we als { error, field } naar de app sturen. */
class ApiError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/** Zet een rij uit de users-tabel om naar wat de app mag zien (zonder wachtwoord). */
const publicUser = (u) => ({ id: u.id, username: u.username, phone: u.phone, createdAt: Number(u.created_at) });

/** Maakt een token voor een gebruiker (60 dagen geldig). */
const tokenFor = (userId) => jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '60d' });

/** Vriendschap altijd opslaan als (kleinste id, grootste id). */
const pair = (x, y) => (x < y ? [x, y] : [y, x]);

/** Express-route die async mag zijn: fouten komen in de foutafhandeling onderaan terecht. */
const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

/** Middleware: controleert het token, zet req.user en gaat dan door naar de route. */
function requireAuth(req, _res, next) {
  (async () => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new ApiError(401, 'Niet ingelogd.');
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      throw new ApiError(401, 'Je sessie is verlopen. Log opnieuw in.');
    }
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [payload.sub]);
    if (!rows[0]) throw new ApiError(401, 'Account niet gevonden.');
    req.user = rows[0];
  })().then(() => next(), next); // gelukt → volgende stap; fout → foutafhandeling
}

/** Id's van al mijn vrienden. */
async function friendIdsOf(userId) {
  const { rows } = await query('SELECT a, b FROM friendships WHERE a = $1 OR b = $1', [userId]);
  return rows.map((r) => (r.a === userId ? r.b : r.a));
}

/** Ruimt verlopen momenten op (er is geen geschiedenis). */
async function deleteExpired() {
  await query('DELETE FROM moments WHERE end_at <= $1', [now()]);
}

/** Zet een moment-rij om naar het formaat van de app. */
function momentOut(row, { forAuthor, viewerId }) {
  const m = {
    id: row.id,
    authorId: row.author_id,
    ...row.data,
    createdAt: Number(row.created_at),
  };
  if (forAuthor) {
    // De deler ziet alle reacties en hoeveel mensen contact opnamen.
    m.reactions = row.reactions;
    m.contacts = row.contacts;
  } else {
    // Een vriend ziet enkel zijn eigen reactie, en niets van de ontvangers of de teller.
    m.reactions = row.reactions.filter((r) => r.userId === viewerId);
    delete m.excludedIds;
    delete m.friendIds;
    delete m.bubbleIds;
    delete m.spots;
  }
  return m;
}

/** Hoeveel plekken er nog zijn (null = geen aantal gekozen). */
const spotsLeft = (row) => (row.data.spots ? Math.max(0, row.data.spots - row.contacts.length) : null);

/**
 * Wie krijgt dit moment? Leden van de gekozen bubbels van de deler (min de uitgevinkten)
 * plus de losse vrienden. Alleen mensen die (nog) vriend zijn van de deler.
 */
async function recipientsOf(authorId, data) {
  const friends = new Set(await friendIdsOf(authorId));
  const { rows: bubbles } = await query('SELECT id, member_ids FROM bubbles WHERE owner_id = $1', [authorId]);
  const fromBubbles = bubbles.filter((b) => (data.bubbleIds ?? []).includes(b.id)).flatMap((b) => b.member_ids);
  const excluded = new Set(data.excludedIds ?? []);
  const ids = new Set([...fromBubbles.filter((id) => !excluded.has(id)), ...(data.friendIds ?? [])]);
  return [...ids].filter((id) => friends.has(id) && id !== authorId);
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** Om te controleren of de server leeft (Railway healthcheck). */
app.get('/health', (_req, res) => res.json({ ok: true }));

/** Account maken. */
app.post(
  '/api/register',
  route(async (req, res) => {
    const { username, phone, password } = req.body ?? {};
    const err = validateUsername(username) ?? validatePhone(phone) ?? validatePassword(password);
    if (err) throw new ApiError(400, err);
    const p = normalizePhone(phone);
    const { rows: exists } = await query('SELECT 1 FROM users WHERE phone = $1', [p]);
    if (exists.length) throw new ApiError(409, 'Er is al een account met dit gsm-nummer.', 'phone');
    const user = {
      id: newId(),
      username: normalizeUsername(username),
      phone: p,
      password_hash: await bcrypt.hash(password, 10),
      invite_code: newInviteCode(),
      created_at: now(),
    };
    await query(
      'INSERT INTO users (id, username, phone, password_hash, invite_code, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [user.id, user.username, user.phone, user.password_hash, user.invite_code, user.created_at],
    );
    res.json({ token: tokenFor(user.id), user: publicUser(user), inviteCode: user.invite_code });
  }),
);

/** Inloggen met gsm-nummer en wachtwoord. */
app.post(
  '/api/login',
  route(async (req, res) => {
    const { phone, password } = req.body ?? {};
    const { rows } = await query('SELECT * FROM users WHERE phone = $1', [normalizePhone(phone)]);
    const user = rows[0];
    // Zelfde melding voor "onbekend nummer" en "fout wachtwoord".
    if (!user || !(await bcrypt.compare(String(password ?? ''), user.password_hash))) {
      throw new ApiError(401, 'Gsm-nummer of wachtwoord klopt niet.');
    }
    res.json({ token: tokenFor(user.id), user: publicUser(user), inviteCode: user.invite_code });
  }),
);

/** Mijn account. */
app.get(
  '/api/me',
  requireAuth,
  route(async (req, res) => res.json({ user: publicUser(req.user), inviteCode: req.user.invite_code })),
);

/** Naam, gsm-nummer of wachtwoord wijzigen (altijd met huidig wachtwoord). */
app.patch(
  '/api/me',
  requireAuth,
  route(async (req, res) => {
    const { currentPassword, username, phone, newPassword } = req.body ?? {};
    if (!(await bcrypt.compare(String(currentPassword ?? ''), req.user.password_hash))) {
      throw new ApiError(403, 'Je huidige wachtwoord klopt niet.', 'currentPassword');
    }
    const next = { ...req.user };
    if (username !== undefined) {
      const e = validateUsername(username);
      if (e) throw new ApiError(400, e, 'username');
      next.username = normalizeUsername(username);
    }
    if (phone !== undefined) {
      const e = validatePhone(phone);
      if (e) throw new ApiError(400, e, 'phone');
      const p = normalizePhone(phone);
      const { rows } = await query('SELECT 1 FROM users WHERE phone = $1 AND id <> $2', [p, req.user.id]);
      if (rows.length) throw new ApiError(409, 'Er is al een account met dit gsm-nummer.', 'phone');
      next.phone = p;
    }
    if (newPassword) {
      const e = validatePassword(newPassword);
      if (e) throw new ApiError(400, e, 'password');
      next.password_hash = await bcrypt.hash(newPassword, 10);
    }
    await query('UPDATE users SET username = $1, phone = $2, password_hash = $3 WHERE id = $4', [
      next.username,
      next.phone,
      next.password_hash,
      req.user.id,
    ]);
    res.json({ user: publicUser(next), inviteCode: next.invite_code });
  }),
);

/** Wie hoort bij deze uitnodigingscode? (Openbaar: het invite-scherm toont de naam.) */
app.get(
  '/api/invites/:code',
  route(async (req, res) => {
    const { rows } = await query('SELECT id, username FROM users WHERE invite_code = $1', [req.params.code]);
    if (!rows[0]) throw new ApiError(404, 'Onbekende code.');
    res.json({ inviter: { id: rows[0].id, username: rows[0].username } });
  }),
);

/** Uitnodiging accepteren: wederzijds vrienden worden. */
app.post(
  '/api/invites/:code/accept',
  requireAuth,
  route(async (req, res) => {
    const { rows } = await query('SELECT id FROM users WHERE invite_code = $1', [req.params.code]);
    const inviter = rows[0];
    if (!inviter) return res.json({ result: 'invalid' });
    if (inviter.id === req.user.id) return res.json({ result: 'self' });
    const [a, b] = pair(inviter.id, req.user.id);
    const { rows: ins } = await query(
      'INSERT INTO friendships (a, b, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING a',
      [a, b, now()],
    );
    res.json({ result: ins.length ? 'added' : 'already' });
  }),
);

/** Vriendschap beëindigen; die persoon verdwijnt ook uit mijn bubbels. */
app.delete(
  '/api/friends/:id',
  requireAuth,
  route(async (req, res) => {
    const [a, b] = pair(req.user.id, req.params.id);
    await query('DELETE FROM friendships WHERE a = $1 AND b = $2', [a, b]);
    const { rows } = await query('SELECT id, member_ids FROM bubbles WHERE owner_id = $1', [req.user.id]);
    for (const bub of rows) {
      const members = bub.member_ids.filter((m) => m !== req.params.id);
      await query('UPDATE bubbles SET member_ids = $1 WHERE id = $2', [JSON.stringify(members), bub.id]);
    }
    res.json({ ok: true });
  }),
);

/**
 * Alles wat de app nodig heeft in één keer: mijn vrienden, mijn bubbels, de momenten
 * die met mij gedeeld zijn (feed) en mijn eigen momenten.
 */
app.get(
  '/api/state',
  requireAuth,
  route(async (req, res) => {
    await deleteExpired();
    const me = req.user.id;
    const friendIds = await friendIdsOf(me);
    const [{ rows: friendRows }, { rows: bubbleRows }, { rows: momentRows }] = await Promise.all([
      query('SELECT * FROM users WHERE id = ANY($1)', [friendIds]),
      query('SELECT * FROM bubbles WHERE owner_id = $1 ORDER BY created_at', [me]),
      query('SELECT * FROM moments WHERE author_id = $1 OR author_id = ANY($2)', [me, friendIds]),
    ]);
    // Bubbels van mijn vrienden waar ik in zit (om te weten welke momenten voor mij zijn).
    const { rows: theirBubbles } = await query('SELECT id FROM bubbles WHERE owner_id = ANY($1) AND member_ids @> $2', [
      friendIds,
      JSON.stringify([me]),
    ]);
    const bubblesWithMe = new Set(theirBubbles.map((b) => b.id));
    const friendSet = new Set(friendIds);

    const feed = momentRows
      .filter(
        (r) =>
          r.author_id !== me &&
          ((r.data.bubbleIds ?? []).some((id) => bubblesWithMe.has(id)) || (r.data.friendIds ?? []).includes(me)) &&
          !(r.data.excludedIds ?? []).includes(me) &&
          spotsLeft(r) !== 0, // vol = verdwijnt bij de vrienden
      )
      .map((r) => momentOut(r, { forAuthor: false, viewerId: me }));
    const mine = momentRows.filter((r) => r.author_id === me).map((r) => momentOut(r, { forAuthor: true, viewerId: me }));

    res.json({
      friends: friendRows.map(publicUser),
      // Alleen leden die (nog) vriend zijn.
      bubbles: bubbleRows.map((b) => ({
        id: b.id,
        ownerId: b.owner_id,
        name: b.name,
        memberIds: b.member_ids.filter((id) => friendSet.has(id)),
        createdAt: Number(b.created_at),
      })),
      feed,
      myMoments: mine,
      serverTime: now(),
    });
  }),
);

/** Bubbel maken. */
app.post(
  '/api/bubbles',
  requireAuth,
  route(async (req, res) => {
    const name = String(req.body?.name ?? '').trim().slice(0, 30);
    if (!name) throw new ApiError(400, 'Geef je bubbel een naam.');
    const friends = new Set(await friendIdsOf(req.user.id));
    const members = [...new Set(req.body?.memberIds ?? [])].filter((id) => friends.has(id));
    const id = newId();
    await query('INSERT INTO bubbles (id, owner_id, name, member_ids, created_at) VALUES ($1,$2,$3,$4,$5)', [
      id,
      req.user.id,
      name,
      JSON.stringify(members),
      now(),
    ]);
    res.json({ id });
  }),
);

/** Bubbel aanpassen (alleen je eigen). */
app.put(
  '/api/bubbles/:id',
  requireAuth,
  route(async (req, res) => {
    const name = String(req.body?.name ?? '').trim().slice(0, 30);
    if (!name) throw new ApiError(400, 'Geef je bubbel een naam.');
    const friends = new Set(await friendIdsOf(req.user.id));
    const members = [...new Set(req.body?.memberIds ?? [])].filter((id) => friends.has(id));
    await query('UPDATE bubbles SET name = $1, member_ids = $2 WHERE id = $3 AND owner_id = $4', [
      name,
      JSON.stringify(members),
      req.params.id,
      req.user.id,
    ]);
    res.json({ ok: true });
  }),
);

/** Bubbel verwijderen (alleen je eigen). */
app.delete(
  '/api/bubbles/:id',
  requireAuth,
  route(async (req, res) => {
    await query('DELETE FROM bubbles WHERE id = $1 AND owner_id = $2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  }),
);

/** Moment delen. Stuurt pushmeldingen naar de ontvangers. */
app.post(
  '/api/moments',
  requireAuth,
  route(async (req, res) => {
    const b = req.body ?? {};
    const feelings = (Array.isArray(b.feelings) ? b.feelings : []).map((f) => String(f).slice(0, 40)).filter(Boolean);
    if (feelings.length === 0) throw new ApiError(400, 'Kies waar je zin in hebt.');
    if (!['now', 'from', 'between'].includes(b.mode)) throw new ApiError(400, 'Ongeldig tijdvak.');
    const start = Number(b.start);
    const end = Number(b.end);
    if (!(end > now()) || !(end > start)) throw new ApiError(400, 'Dat tijdvak is al voorbij.');
    const data = {
      feelings,
      mode: b.mode,
      start,
      end,
      place: b.place ? String(b.place).slice(0, 60) : undefined,
      note: b.note ? String(b.note).slice(0, 200) : undefined,
      bubbleIds: Array.isArray(b.bubbleIds) ? b.bubbleIds : [],
      friendIds: Array.isArray(b.friendIds) ? b.friendIds : undefined,
      excludedIds: Array.isArray(b.excludedIds) ? b.excludedIds : undefined,
      spots: b.spots ? Math.max(1, Math.min(50, Number(b.spots))) : undefined,
    };
    const recipients = await recipientsOf(req.user.id, data);
    if (recipients.length === 0) throw new ApiError(400, 'Kies minstens één vriend of bubbel.');
    const moment = { id: newId(), author_id: req.user.id, data, created_at: now() };
    await query('INSERT INTO moments (id, author_id, data, end_at, created_at) VALUES ($1,$2,$3,$4,$5)', [
      moment.id,
      moment.author_id,
      JSON.stringify(data),
      end,
      moment.created_at,
    ]);
    res.json({ id: moment.id });
    // Meldingen pas na het antwoord, zodat delen snel aanvoelt.
    notifyNewMoment({ id: moment.id, authorId: req.user.id, data }, req.user, recipients);
  }),
);

/** Eigen moment afsluiten ("geregeld") of verwijderen. */
app.delete(
  '/api/moments/:id',
  requireAuth,
  route(async (req, res) => {
    await query('DELETE FROM moments WHERE id = $1 AND author_id = $2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  }),
);

/** Haalt een moment op dat met mij gedeeld is (anders 404). */
async function visibleMoment(id, me) {
  const { rows } = await query('SELECT * FROM moments WHERE id = $1 AND end_at > $2', [id, now()]);
  const m = rows[0];
  if (!m || m.author_id === me) throw new ApiError(404, 'Moment niet gevonden.');
  const recipients = await recipientsOf(m.author_id, m.data);
  if (!recipients.includes(me)) throw new ApiError(404, 'Moment niet gevonden.');
  return m;
}

/** Reageren met een emoji (null = reactie weghalen). Max. één per persoon. */
app.post(
  '/api/moments/:id/react',
  requireAuth,
  route(async (req, res) => {
    const m = await visibleMoment(req.params.id, req.user.id);
    const emoji = req.body?.emoji ? String(req.body.emoji).slice(0, 8) : null;
    const others = m.reactions.filter((r) => r.userId !== req.user.id);
    const next = emoji ? [...others, { userId: req.user.id, emoji, at: now() }] : others;
    await query('UPDATE moments SET reactions = $1 WHERE id = $2', [JSON.stringify(next), m.id]);
    res.json({ ok: true });
  }),
);

/** Iemand tikte op Bel of WhatsApp: telt één plek af (max. één keer per persoon). */
app.post(
  '/api/moments/:id/contact',
  requireAuth,
  route(async (req, res) => {
    const m = await visibleMoment(req.params.id, req.user.id);
    if (!m.contacts.some((c) => c.userId === req.user.id)) {
      const via = req.body?.via === 'call' ? 'call' : 'whatsapp';
      const next = [...m.contacts, { userId: req.user.id, via, at: now() }];
      await query('UPDATE moments SET contacts = $1 WHERE id = $2', [JSON.stringify(next), m.id]);
    }
    res.json({ ok: true });
  }),
);

/** Pushtoken van dit toestel registreren. */
app.put(
  '/api/push-token',
  requireAuth,
  route(async (req, res) => {
    const token = String(req.body?.token ?? '');
    if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) throw new ApiError(400, 'Ongeldig pushtoken.');
    await query(
      `INSERT INTO push_tokens (token, user_id, platform, created_at) VALUES ($1,$2,$3,$4)
       ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform`,
      [token, req.user.id, String(req.body?.platform ?? 'unknown'), now()],
    );
    res.json({ ok: true });
  }),
);

/** Pushtoken van dit toestel afmelden (bij uitloggen). */
app.delete(
  '/api/push-token',
  requireAuth,
  route(async (req, res) => {
    await query('DELETE FROM push_tokens WHERE token = $1 AND user_id = $2', [String(req.body?.token ?? ''), req.user.id]);
    res.json({ ok: true });
  }),
);

/** Meldingsinstellingen ophalen. */
app.get(
  '/api/notify-settings',
  requireAuth,
  route(async (req, res) => {
    const { rows } = await query('SELECT settings FROM notify_settings WHERE user_id = $1', [req.user.id]);
    res.json({ settings: rows[0]?.settings ?? null });
  }),
);

/** Meldingsinstellingen bewaren (de server heeft ze nodig om pushmeldingen te kunnen sturen). */
app.put(
  '/api/notify-settings',
  requireAuth,
  route(async (req, res) => {
    const settings = req.body?.settings;
    if (!settings || typeof settings !== 'object') throw new ApiError(400, 'Ongeldige instellingen.');
    await query(
      `INSERT INTO notify_settings (user_id, settings) VALUES ($1,$2)
       ON CONFLICT (user_id) DO UPDATE SET settings = EXCLUDED.settings`,
      [req.user.id, JSON.stringify(settings)],
    );
    res.json({ ok: true });
  }),
);

// Foutafhandeling: ApiError → nette melding; al de rest → 500 (en loggen).
app.use((err, _req, res, _next) => {
  if (err instanceof ApiError) return res.status(err.status).json({ error: err.message, field: err.field });
  console.error(err);
  res.status(500).json({ error: 'Er ging iets mis op de server.' });
});

await connect();
app.listen(PORT, () => console.log(`Moments-server luistert op poort ${PORT}`));
