/**
 * EditAccount.tsx – formulier om één gegeven van je account te wijzigen:
 * je naam, je gsm-nummer óf je wachtwoord (elk apart).
 *
 * Verschijnt op het tabblad "ik" (src/app/(tabs)/me.tsx) als je bij een gegeven op
 * "wijzig" tikt. Opslaan vraagt ALTIJD je huidige wachtwoord, zodat niemand anders
 * die even je gsm vastheeft je account kan overnemen.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuthError, useAuth } from '../lib/auth';
import { colors, fonts } from '../lib/theme';
import {
  normalizePhone,
  normalizeUsername,
  USERNAME_RULE,
  validatePassword,
  validatePhone,
  validateUsername,
} from '../lib/validation';
import { Button, Field, FormError } from './ui';

/** Welk gegeven je wijzigt. */
export type AccountField = 'username' | 'phone' | 'password';

/** Velden in dit formulier. */
type F = 'value' | 'confirm' | 'currentPassword';

/** Teksten per gegeven. */
const TITLES: Record<AccountField, string> = {
  username: 'naam wijzigen',
  phone: 'gsm-nummer wijzigen',
  password: 'wachtwoord wijzigen',
};

/**
 * - `field`: welk gegeven je wijzigt
 * - `onDone(saved)`: wordt aangeroepen als het formulier sluit (`true` na opslaan, `false` bij Annuleer)
 */
export function EditAccount({ field, onDone }: { field: AccountField; onDone: (saved: boolean) => void }) {
  const { user, updateAccount } = useAuth();

  // Startwaarde: je huidige naam of nummer (een wachtwoord kennen we niet, dus leeg).
  const initial = field === 'username' ? user?.username ?? '' : field === 'phone' ? user?.phone ?? '' : '';
  const [v, setV] = useState<Record<F, string>>({ value: initial, confirm: '', currentPassword: '' });
  // Welke velden de gebruiker al verlaten heeft: pas dan tonen we hun fout.
  const [touched, setTouched] = useState<Record<F, boolean>>({ value: false, confirm: false, currentPassword: false });
  // Fouten die pas bij het opslaan blijken (bv. "nummer al in gebruik", "huidig wachtwoord klopt niet").
  const [serverErr, setServerErr] = useState<Partial<Record<F, string>>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Is er echt iets veranderd?
  const changed =
    field === 'username'
      ? normalizeUsername(v.value) !== user?.username
      : field === 'phone'
        ? normalizePhone(v.value) !== user?.phone
        : v.value.length > 0;

  // Huidige fout per veld (null = in orde).
  const errors: Record<F, string | null> = {
    value:
      serverErr.value ??
      (field === 'username' ? validateUsername(v.value) : field === 'phone' ? validatePhone(v.value) : validatePassword(v.value)),
    confirm: field === 'password' && v.confirm !== v.value ? 'De wachtwoorden zijn niet hetzelfde.' : null,
    currentPassword: serverErr.currentPassword ?? (v.currentPassword ? null : 'Vul je huidige wachtwoord in.'),
  };
  const valid = Object.values(errors).every((e) => !e);
  const shown = (f: F) => (touched[f] ? errors[f] : null);

  // Handlers per veld: bij typen verdwijnen oude fouten, bij verlaten tonen we de fout.
  const set = (f: F) => (val: string) => {
    setV((s) => ({ ...s, [f]: val }));
    setServerErr((s) => ({ ...s, [f]: undefined }));
    setFormErr(null);
  };
  const blur = (f: F) => () => setTouched((s) => ({ ...s, [f]: true }));

  const save = async () => {
    setTouched({ value: true, confirm: true, currentPassword: true });
    if (!changed) {
      setFormErr('Je hebt nog niets gewijzigd.');
      return;
    }
    if (!valid || busy) return;
    setBusy(true);
    try {
      // Alleen het ene gegeven meesturen dat je wijzigt.
      await updateAccount({
        currentPassword: v.currentPassword,
        username: field === 'username' ? v.value : undefined,
        phone: field === 'phone' ? v.value : undefined,
        newPassword: field === 'password' ? v.value : undefined,
      });
      onDone(true);
    } catch (e) {
      if (e instanceof AuthError && e.field === 'currentPassword') setServerErr({ currentPassword: e.message });
      else if (e instanceof AuthError && (e.field === 'phone' || e.field === 'username')) setServerErr({ value: e.message });
      else setFormErr(e instanceof Error ? e.message : 'Er ging iets mis. Probeer opnieuw.');
      setBusy(false);
    }
  };

  return (
    <View style={st.card}>
      <Text style={st.label}>{TITLES[field]}</Text>
      <View style={{ gap: 22, marginTop: 12 }}>
        {/* Het nieuwe gegeven */}
        {field === 'username' ? (
          <Field
            label="Nieuwe naam"
            value={v.value}
            onChangeText={set('value')}
            onBlur={blur('value')}
            error={shown('value')}
            hint={USERNAME_RULE}
            maxLength={20}
            autoFocus
          />
        ) : field === 'phone' ? (
          <Field
            label="Nieuw gsm-nummer"
            placeholder="0470 12 34 56"
            value={v.value}
            onChangeText={set('value')}
            onBlur={blur('value')}
            error={shown('value')}
            hint="hiermee log je voortaan in"
            keyboardType="phone-pad"
            autoComplete="tel"
            autoFocus
          />
        ) : (
          <>
            <Field
              label="Nieuw wachtwoord"
              secure
              value={v.value}
              onChangeText={set('value')}
              onBlur={blur('value')}
              error={shown('value')}
              hint="minstens 8 tekens, met een letter en een cijfer"
              autoComplete="new-password"
              textContentType="newPassword"
              autoFocus
            />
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
          </>
        )}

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
  // Zelfde "vel papier"-kaart als de accountkaart.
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
