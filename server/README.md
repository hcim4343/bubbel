# Moments-server

De server achter Moments: accounts, vrienden, bubbels, momenten, reacties en
pushmeldingen. Node.js (Express) met een Postgres-database.

## Lokaal draaien

```bash
cd server
npm install
npm run dev            # http://localhost:3000
```

Zonder `DATABASE_URL` gebruikt de server een ingebouwde Postgres (PGlite) die zijn
gegevens in `server/.data/` bewaart, dus je hoeft niets te installeren.
Met `PUSH_DRY_RUN=true` worden pushmeldingen enkel gelogd.

De app laat je dan met deze server praten:

```bash
EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo start --web
```

(Op een Android-toestel of emulator gebruik je het IP-adres van je computer in plaats van `localhost`.)

## Op Railway zetten

1. **Nieuw project** op railway.com → *Deploy from GitHub repo* → kies deze repository.
2. In de service: **Settings → Source → Root Directory** = `/server`.
   Railway herkent Node.js en start met `npm start`.
3. **Database:** in het project *New → Database → PostgreSQL*.
4. **Variables** van de server-service:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (verwijzing naar de database-service)
   - `JWT_SECRET` = een lange willekeurige tekst (bv. 64 tekens); nooit delen
5. **Settings → Networking → Generate Domain** geeft je een adres zoals
   `https://moments-server-production.up.railway.app`.
   Controleer: `<adres>/health` moet `{"ok":true}` tonen.
   Optioneel: zet *Healthcheck Path* op `/health`.

## De app aan de server koppelen

- **Web (GitHub Pages):** GitHub → *Settings → Secrets and variables → Actions →
  Variables* → `API_URL` = het Railway-adres. Bij de volgende push bouwt de workflow
  de site met dat adres.
- **Android (EAS-build):** zet `EXPO_PUBLIC_API_URL` als omgevingsvariabele in je
  EAS-project of in `eas.json` bij het build-profiel.

## Pushmeldingen op Android

1. `npx eas-cli@latest init` – koppelt de app aan een Expo-project en zet
   `extra.eas.projectId` in de config (nodig voor een pushtoken).
2. Firebase-project aanmaken en FCM-gegevens toevoegen met
   `npx eas-cli@latest credentials` (Android → FCM V1).
3. Een build maken: `npx eas-cli@latest build -p android --profile development`
   (of preview/production). In Expo Go werken pushmeldingen op Android niet.

Daarna: meldingen aanzetten op het tabblad "ik". De app registreert het toestel bij de
server, en de server stuurt een melding als iemand iets met je deelt, ook als de app dicht is.

