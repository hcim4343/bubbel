/**
 * db.js – verbinding met de database en het aanmaken van de tabellen.
 *
 * - Op Railway (of elders) zet je DATABASE_URL: dan gebruiken we echte Postgres.
 * - Lokaal zonder DATABASE_URL gebruiken we PGlite: een volledige Postgres die in
 *   Node draait en zijn gegevens in de map server/.data bewaart. Zo kun je de server
 *   testen zonder zelf Postgres te installeren.
 *
 * Beide geven hetzelfde terug: `await query(sql, params)` → { rows }.
 */

/** De tabellen. Wordt bij elke start uitgevoerd; "IF NOT EXISTS" maakt dat veilig. */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL,           -- weergavenaam, niet uniek
  phone         TEXT NOT NULL UNIQUE,    -- uniek, hiermee log je in
  password_hash TEXT NOT NULL,           -- bcrypt-hash, nooit het wachtwoord zelf
  invite_code   TEXT NOT NULL UNIQUE,    -- code in je invite link
  created_at    BIGINT NOT NULL
);

-- Vriendschap tussen twee mensen; a is altijd de "kleinste" id, zodat elk paar één keer voorkomt.
CREATE TABLE IF NOT EXISTS friendships (
  a          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (a, b)
);

CREATE TABLE IF NOT EXISTS bubbles (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  member_ids JSONB NOT NULL DEFAULT '[]',
  created_at BIGINT NOT NULL
);

-- Een moment. De inhoud (gevoelens, tijd, plaats, ontvangers...) staat in "data";
-- end_at staat apart zodat we verlopen momenten makkelijk kunnen opruimen.
CREATE TABLE IF NOT EXISTS moments (
  id         TEXT PRIMARY KEY,
  author_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data       JSONB NOT NULL,
  reactions  JSONB NOT NULL DEFAULT '[]',
  contacts   JSONB NOT NULL DEFAULT '[]',
  end_at     BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS moments_end_at ON moments(end_at);

-- Expo-pushtokens: één per toestel waarop je ingelogd bent.
CREATE TABLE IF NOT EXISTS push_tokens (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform   TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

-- Meldingsinstellingen per gebruiker (aan/uit, rustige uren, geluid per bubbel, tijdzone).
CREATE TABLE IF NOT EXISTS notify_settings (
  user_id  TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings JSONB NOT NULL
);
`;

let impl = null;

/** Maakt verbinding en zorgt dat de tabellen bestaan. Eén keer aanroepen bij het opstarten. */
export async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      // Binnen Railway (privé-netwerk) is SSL niet nodig. Via de publieke URL zet je PGSSL=true.
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
    });
    impl = { query: (sql, params) => pool.query(sql, params), exec: (sql) => pool.query(sql) };
    console.log('Database: Postgres via DATABASE_URL');
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = new URL('../.data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
    const db = new PGlite(dir);
    impl = { query: (sql, params) => db.query(sql, params), exec: (sql) => db.exec(sql) };
    console.log(`Database: lokaal (PGlite) in ${dir}`);
  }
  await impl.exec(SCHEMA);
}

/** Voert één SQL-opdracht uit met parameters ($1, $2, ...). Geeft { rows } terug. */
export function query(sql, params = []) {
  if (!impl) throw new Error('Database nog niet verbonden');
  return impl.query(sql, params);
}
