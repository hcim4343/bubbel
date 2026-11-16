/**
 * EditAccount.tsx – formulier om je gebruikersnaam en/of wachtwoord te wijzigen.
 *
 * Verschijnt op het welkomstscherm (src/app/index.tsx) als je op "✎ wijzig" tikt.
 * - Laat je "Nieuw wachtwoord" leeg, dan blijft je huidige wachtwoord behouden.
 * - Opslaan vraagt ALTIJD je huidige wachtwoord, zodat niemand anders die even je
 *   gsm vastheeft je account kan overnemen.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuthError, useAuth } from '../lib/auth';
import { colors, fonts } from '../lib/theme';
import { USERNAME_RULE, normalizeUsername, validatePassword, validateUsername } from '../lib/validation';
import { Button, Field, FormError } from './ui';

/** De velden van dit formulier. */
type F = 'username' | 'newPassword' | 'confirm' | 'currentPassword';

/**
 * `onDone(saved)` wordt aangeroepen als het formulier sluit:
 * `true` na succesvol opslaan, `false` bij Annuleer.
 */
export function EditAccount({ onDone }: { onDone: (saved: boolean) => void }) {
  const { user, updateAccount } = useAuth();

  // Wat er in de velden staat. De gebruikersnaam begint ingevuld met de huidige naam.
  const [v, setV] = useState({ username: user?.username ?? '', newPassword: '', confirm: '', currentPassword: '' });
  // Welke velden de gebruiker al verlaten heeft: pas dan tonen we hun fout (niet al tijdens het typen).
  const [touched, setTouched] = useState<Record<F, boolean>>({ username: false, newPassword: false, confirm: false, currentPassword: false });
  // Fouten die pas bij het opslaan blijken (bv. "naam al bezet", "huidig wachtwoord klopt niet").
  const [serverErr, setServerErr] = useState<Partial<Record<F, string>>>({});
  // Algemene fout voor het hele formulier.
  const [formErr, setFormErr] = useState<string | null>(null);
  // true terwijl we aan het opslaan zijn (knop toont dan een laadicoontje).
  const [busy, setBusy] = useState(false);

  // Wat wil de gebruiker eigenlijk veranderen?
  const usernameChanged = normalizeUsername(v.username) !== user?.username;
  const passwordChanged = v.newPassword.length > 0 || v.confirm.length > 0;
  const nothingChanged = !usernameChanged && !passwordChanged;

  // Huidige fout per veld (null = in orde). Wachtwoordregels gelden alleen als je een nieuw wachtwoord invult.
  const errors: Record<F, string | null> = {
    username: serverErr.username ?? validateUsername(v.username),
    newPassword: passwordChanged ? validatePassword(v.newPassword) : null,
    confirm: passwordChanged && v.confirm !== v.newPassword ? 'De wachtwoorden zijn niet hetzelfde.' : null,
    currentPassword: serverErr.currentPassword ?? (v.currentPassword ? null : 'Vul je huidige wachtwoord in.'),
  };
  const valid = Object.values(errors).every((e) => !e) && !nothingChanged;
  // De fout die we effectief tonen: alleen voor velden die al "aangeraakt" zijn.
  const shown = (f: F) => (touched[f] ? errors[f] : null);

  // Maakt een onChangeText-handler voor veld `f`. Bij typen verdwijnen oude fouten van dat veld.
  const set = (f: F) => (val: string) => {
    setV((s) => ({ ...s, [f]: val }));
    setServerErr((s) => ({ ...s, [f]: undefined }));
    setFormErr(null);
  };
  // Maakt een onBlur-handler: markeert het veld als aangeraakt zodra je het verlaat.
  const blur = (f: F) => () => setTouched((s) => ({ ...s, [f]: true }));

  const save = async () => {
    // Bij opslaan tonen we alle fouten, ook van velden die je nog niet aanraakte.
    setTouched({ username: true, newPassword: true, confirm: true, currentPassword: true });
    if (nothingChanged) {
      setFormErr('Je hebt nog niets gewijzigd.');
      return;
    }
    if (!valid || busy) return;
    setBusy(true);
    try {
      // Alleen meesturen wat echt veranderd is.
      await updateAccount({
        currentPassword: v.currentPassword,
        username: usernameChanged ? v.username : undefined,
        newPassword: passwordChanged ? v.newPassword : undefined,
      });
      onDone(true);
    } catch (e) {
      // Fout bij een bepaald veld? Toon ze daar. Anders bovenaan het formulier.
      if (e instanceof AuthError && (e.field === 'username' || e.field === 'currentPassword')) {
        setServerErr({ [e.field]: e.message });
      } else {
        setFormErr(e instanceof Error ? e.message : 'Er ging iets mis. Probeer opnieuw.');
      }
      setBusy(false);
    }
  };

  return (
    <View style={st.card}>
      <Text style={st.label}>account wijzigen</Text>
      <View style={{ gap: 24, marginTop: 14 }}>
        <Field
          label="Gebruikersnaam"
          value={v.username}
          onChangeText={set('username')}
          onBlur={blur('username')}
          error={shown('username')}
          hint={USERNAME_RULE}
          maxLength={20}
          autoComplete="username"
        />
        <Field
          label="Nieuw wachtwoord"
          placeholder="laat leeg om te houden"
          secure
          value={v.newPassword}
          onChangeText={set('newPassword')}
          onBlur={blur('newPassword')}
          error={shown('newPassword')}
          hint={passwordChanged ? 'minstens 8 tekens, met een letter en een cijfer' : undefined}
          autoComplete="new-password"
          textContentType="newPassword"
        />
        {/* Het herhaalveld verschijnt pas als je een nieuw wachtwoord begint te typen */}
        {passwordChanged ? (
          <Field
            label="Herhaal nieuw wachtwoord"
            secure
            value={v.confirm}
            onChangeText={set('confirm')}
            onBlur={blur('confirm')}
            error={shown('confirm')}
            autoComplete="new-password"
            textContentType="newPassword"
          />
        ) : null}

        {/* Huidig wachtwoord in een apart vakje, omdat het altijd nodig is om op te slaan */}
        <View style={st.confirmBox}>
          <Field
            label="Huidig wachtwoord"
            placeholder="ter bevestiging"
            secure
            value={v.currentPassword}
            onChangeText={set('currentPassword')}
            onBlur={blur('currentPassword')}
            error={shown('currentPassword')}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={save} // Enter in dit veld = opslaan
          />
        </View>

        <FormError message={formErr} />
        <Button label="Opslaan" onPress={save} loading={busy} />
        <Button label="Annuleer" kind="quiet" onPress={() => onDone(false)} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  // Zelfde "vel papier"-kaart als de accountkaart op het welkomstscherm.
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 20,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  label: { fontFamily: fonts.hand, fontSize: 24, color: colors.clay },
  // Vakje rond "Huidig wachtwoord", met een gele streep links om het op te laten vallen.
  confirmBox: {
    backgroundColor: colors.paper,
    borderRadius: 6,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: colors.sun,
  },
});
