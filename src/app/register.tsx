/**
 * register.tsx – account aanmaken (route "/register").
 *
 * Een account heeft een gebruikersnaam, een gsm-nummer en een wachtwoord.
 * Elk veld wordt gecontroleerd met de regels uit src/lib/validation.ts.
 * Na het aanmaken ben je meteen ingelogd.
 * Alleen bereikbaar als je NIET ingelogd bent (zie de route guard in _layout.tsx).
 */
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { AuthScreen, Button, Field, FormError, SwitchLink, t } from '../components/ui';
import { AuthError, useAuth } from '../lib/auth';
import { USERNAME_RULE, validatePassword, validatePhone, validateUsername } from '../lib/validation';

/** De velden van dit formulier. */
type FieldName = 'username' | 'phone' | 'password' | 'confirm';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  // Wat er in de velden staat.
  const [values, setValues] = useState({ username: '', phone: '', password: '', confirm: '' });
  // Welke velden de gebruiker al verlaten heeft: pas dan tonen we hun fout (niet al tijdens het typen).
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({
    username: false,
    phone: false,
    password: false,
    confirm: false,
  });
  // Fouten die pas bij het aanmaken blijken, bv. "gebruikersnaam al bezet".
  const [serverErrors, setServerErrors] = useState<Partial<Record<FieldName, string>>>({});
  // Algemene fout voor het hele formulier.
  const [formError, setFormError] = useState<string | null>(null);
  // true terwijl het account aangemaakt wordt (knop toont dan een laadicoontje).
  const [busy, setBusy] = useState(false);

  // Huidige fout per veld (null = in orde). Een fout van de server gaat voor.
  const errors: Record<FieldName, string | null> = {
    username: serverErrors.username ?? validateUsername(values.username),
    phone: serverErrors.phone ?? validatePhone(values.phone),
    password: validatePassword(values.password),
    confirm: !values.confirm
      ? 'Herhaal je wachtwoord.'
      : values.confirm !== values.password
        ? 'De wachtwoorden zijn niet hetzelfde.'
        : null,
  };
  const valid = Object.values(errors).every((e) => !e); // alles in orde?
  // De fout die we effectief tonen: alleen voor velden die je al verlaten hebt (of na "Maak mijn account").
  const shown = (f: FieldName) => (touched[f] ? errors[f] : null);

  // Maakt een onChangeText-handler voor veld `f`. Bij typen verdwijnen oude fouten van dat veld.
  const set = (f: FieldName) => (v: string) => {
    setValues((s) => ({ ...s, [f]: v }));
    setServerErrors((s) => ({ ...s, [f]: undefined }));
    setFormError(null);
  };
  // Maakt een onBlur-handler: markeert het veld als aangeraakt zodra je het verlaat.
  const blur = (f: FieldName) => () => setTouched((s) => ({ ...s, [f]: true }));

  const submit = async () => {
    // Bij versturen tonen we alle fouten, ook van velden die je nog niet aanraakte.
    setTouched({ username: true, phone: true, password: true, confirm: true });
    if (!valid || busy) return;
    setBusy(true);
    try {
      await signUp({ username: values.username, password: values.password, phone: values.phone });
      // Gelukt: je bent nu ingelogd. De route guard in _layout.tsx toont
      // automatisch het welkomstscherm; zelf navigeren is niet nodig.
    } catch (e) {
      // Fout bij een bepaald veld (bv. naam of nummer al in gebruik)? Toon ze daar.
      // Anders onderaan het formulier.
      if (e instanceof AuthError && e.field) setServerErrors({ [e.field]: e.message });
      else setFormError(e instanceof Error ? e.message : 'Er ging iets mis. Probeer opnieuw.');
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      variant="dusk" // landschap bij schemering, om het te onderscheiden van login
      title="Kom erbij."
      subtitle="Geen likes, geen chat. Gewoon zien wie er vrij is, en afspreken."
    >
      <Field
        label="Gebruikersnaam"
        placeholder="User"
        value={values.username}
        onChangeText={set('username')}
        onBlur={blur('username')}
        error={shown('username')}
        hint={USERNAME_RULE}
        autoComplete="username-new"
        textContentType="username"
        maxLength={20}
      />
      <Field
        label="Gsm-nummer"
        placeholder="0470 12 34 56"
        value={values.phone}
        onChangeText={set('phone')}
        onBlur={blur('phone')}
        error={shown('phone')}
        hint="zo kunnen vrienden je bellen of appen"
        keyboardType="phone-pad" // cijfertoetsenbord op de telefoon
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <Field
        label="Wachtwoord"
        placeholder="Minstens 8 tekens"
        secure
        value={values.password}
        onChangeText={set('password')}
        onBlur={blur('password')}
        error={shown('password')}
        hint="minstens 8 tekens, met een letter en een cijfer"
        autoComplete="new-password" // laat de telefoon/browser een sterk wachtwoord voorstellen
        textContentType="newPassword"
      />
      <Field
        label="Herhaal wachtwoord"
        placeholder="Nog een keer"
        secure
        value={values.confirm}
        onChangeText={set('confirm')}
        onBlur={blur('confirm')}
        error={shown('confirm')}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit} // Enter in het laatste veld = account aanmaken
      />
      <FormError message={formError} />
      <Button label="Maak mijn account" onPress={submit} loading={busy} />

      {/* `replace`: zie de uitleg in login.tsx */}
      <SwitchLink question="Heb je al een account?">
        <Link href="/login" replace>
          <Text style={t.link}>Log in</Text>
        </Link>
      </SwitchLink>
    </AuthScreen>
  );
}
