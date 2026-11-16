/**
 * login.tsx – het inlogscherm (route "/login").
 *
 * Inloggen met gsm-nummer en wachtwoord (het gsm-nummer is uniek; gebruikersnamen niet).
 * Onderaan een link naar account aanmaken.
 * Alleen bereikbaar als je NIET ingelogd bent (zie de route guard in _layout.tsx).
 */
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { AuthScreen, Button, Field, FormError, SwitchLink, t } from '../components/ui';
import { AuthError, useAuth } from '../lib/auth';

export default function LoginScreen() {
  const { logIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null); // foutmelding onder het formulier
  const [busy, setBusy] = useState(false); // true terwijl we aan het inloggen zijn

  // De knop werkt pas als beide velden iets bevatten.
  const canSubmit = phone.trim().length > 0 && password.length > 0;

  const submit = async () => {
    if (!canSubmit || busy) return; // niet dubbel versturen
    setBusy(true);
    setError(null);
    try {
      // Inloggen gebeurt met gsm-nummer: dat is uniek, gebruikersnamen niet.
      await logIn(phone, password);
      // Gelukt: we hoeven zelf niet te navigeren. De route guard in _layout.tsx
      // ziet dat je nu ingelogd bent en toont automatisch het welkomstscherm.
    } catch (e) {
      // Fout van ons (AuthError) tonen we letterlijk; iets anders krijgt een algemene melding.
      setError(e instanceof AuthError ? e.message : 'Er ging iets mis. Probeer opnieuw.');
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      variant="afternoon" // landschap in de namiddag
      title="Welkom terug."
      subtitle="Kijk wie er vandaag vrij is."
    >
      <Field
        label="Gsm-nummer"
        placeholder="0470 12 34 56"
        value={phone}
        onChangeText={(v) => {
          setPhone(v);
          setError(null); // oude fout weg zodra je opnieuw typt
        }}
        keyboardType="phone-pad" // cijfertoetsenbord op de telefoon
        autoComplete="tel" // laat de browser/telefoon het nummer voorstellen
        textContentType="telephoneNumber"
        returnKeyType="next"
      />
      <Field
        label="Wachtwoord"
        placeholder="••••••••"
        secure
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit} // Enter in het wachtwoordveld = inloggen
      />
      <FormError message={error} />
      <Button label="Log in" onPress={submit} disabled={!canSubmit} loading={busy} />

      {/* `replace`: vervangt het scherm in plaats van het erbovenop te stapelen,
          zodat "terug" niet heen en weer springt tussen login en account aanmaken. */}
      <SwitchLink question="Nog geen account?">
        <Link href="/register" replace>
          <Text style={t.link}>Kom erbij</Text>
        </Link>
      </SwitchLink>
    </AuthScreen>
  );
}
