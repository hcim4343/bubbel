# Moments

*Stop overplanning and enjoy the moment.*

Expo (React Native + react-native-web) with Expo Router: one codebase for web and Android.

## Run

```bash
npm install
npm run web        # http://localhost:8081
npm run android    # emulator, or Expo Go on your phone
```

## What's here

Only accounts for now: create an account (username, gsm-nummer, password) and log in.

| Path | What |
| --- | --- |
| `src/app/_layout.tsx` | Fonts, auth provider, route guard (logged in → `index`, logged out → `login` / `register`) |
| `src/app/login.tsx` | Log in with username + password |
| `src/app/register.tsx` | Create account with inline validation |
| `src/app/index.tsx` | Placeholder after login (shows account, log out) |
| `src/lib/auth.tsx` | Account + session logic |
| `src/lib/validation.ts` | Username / password / phone rules |
| `src/components/ui.tsx` | Field, Button, AuthScreen (paper sheet over the scene) |
| `src/components/Scene.tsx` | Sun over the hills + handwritten taped note |
| `src/lib/theme.ts` | Colours and fonts (Fraunces, Caveat, DM Sans) |

## Rules

- Username: 3–20 characters, lowercase letters, digits, `.` and `_`, unique, case-insensitive.
- Password: at least 8 characters, with a letter and a digit.
- Gsm-nummer: stored as `+32…`; local Belgian numbers (`0470 …`) are converted, `00…` becomes `+…`. One account per number.

## Note: accounts are local for now

Accounts live on the device (AsyncStorage), with the password stored only as a salted SHA-256 hash.
That is fine for trying the flow, but it is not real security and accounts don't sync between devices.
`signUp` / `logIn` / `logOut` in `src/lib/auth.tsx` are where a real backend plugs in.
