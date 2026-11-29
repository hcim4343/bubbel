/**
 * invite/[code].tsx – het scherm achter een invite link (route "/invite/<code>").
 *
 * Iemand stuurt je zijn link (bv. via WhatsApp). Als je die opent:
 * - ben je ingelogd: je ziet wie je uitnodigt en kunt accepteren → jullie worden vrienden.
 * - ben je niet ingelogd: we onthouden de uitnodiging en vragen je eerst een account te
 *   maken of in te loggen. Daarna verschijnt dit scherm vanzelf opnieuw (zie src/app/_layout.tsx).
 *
 * `[code]` in de bestandsnaam betekent dat dit stuk van de URL een variabele is:
 * /invite/abc123 geeft code = "abc123".
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Note, Scene } from '../../components/Scene';
import { Button } from '../../components/ui';
import { findUserByInviteCode, useAuth, User } from '../../lib/auth';
import { InviteResult, PENDING_INVITE_KEY, useData } from '../../lib/data';
import { colors, fonts } from '../../lib/theme';

export default function InviteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { user } = useAuth();
  const { acceptInvite } = useData();

  // undefined = nog aan het opzoeken, null = onbekende code, anders de uitnodiger.
  const [inviter, setInviter] = useState<Pick<User, 'id' | 'username'> | null | undefined>(undefined);
  const [result, setResult] = useState<InviteResult | null>(null); // uitkomst na accepteren
  const [busy, setBusy] = useState(false);

  // Opzoeken wie bij deze code hoort.
  useEffect(() => {
    if (!code) return;
    findUserByInviteCode(code).then((u) => setInviter(u ?? null));
  }, [code]);

  // Niet ingelogd? Uitnodiging onthouden, zodat ze na inloggen of registreren terugkomt.
  useEffect(() => {
    if (!user && code) AsyncStorage.setItem(PENDING_INVITE_KEY, code);
  }, [user, code]);

  const accept = async () => {
    if (!code || busy) return;
    setBusy(true);
    setResult(await acceptInvite(code));
    setBusy(false);
  };

  /** De tekst en knoppen, afhankelijk van de situatie. */
  const renderBody = () => {
    if (inviter === undefined) return <Text style={st.body}>Even kijken…</Text>;
    if (inviter === null) {
      return (
        <>
          <Text style={st.title}>Deze link werkt niet.</Text>
          <Text style={st.body}>Vraag je vriend om zijn uitnodigingslink nog eens te sturen.</Text>
          <Button label="Naar Moments" kind="quiet" onPress={() => router.replace('/')} />
        </>
      );
    }
    // Niet ingelogd: eerst een account maken of inloggen.
    if (!user) {
      return (
        <>
          <Text style={st.title}>{inviter.username} nodigt je uit.</Text>
          <Text style={st.body}>
            Maak een account of log in. Daarna worden jullie vrienden en zie je wanneer {inviter.username} vrij is.
          </Text>
          <Button label="Maak een account" onPress={() => router.replace('/register')} />
          <Button label="Ik heb al een account" kind="quiet" onPress={() => router.replace('/login')} />
        </>
      );
    }
    if (inviter.id === user.id || result === 'self') {
      return (
        <>
          <Text style={st.title}>Dit is je eigen link.</Text>
          <Text style={st.body}>Stuur hem naar je vrienden; als zij hem openen, worden jullie vrienden.</Text>
          <Button label="Naar je bubbels" kind="quiet" onPress={() => router.replace('/bubbles')} />
        </>
      );
    }
    if (result === 'added' || result === 'already') {
      return (
        <>
          <Text style={st.title}>
            {result === 'added' ? `Jij en ${inviter.username} zijn nu vrienden.` : `Jullie waren al vrienden.`}
          </Text>
          <Text style={st.body}>Zet {inviter.username} in een bubbel om momenten met elkaar te delen.</Text>
          <Button label="Naar je bubbels" onPress={() => router.replace('/bubbles')} />
        </>
      );
    }
    // Ingelogd en nog niet geaccepteerd.
    return (
      <>
        <Text style={st.title}>{inviter.username} nodigt je uit.</Text>
        <Text style={st.body}>Als vrienden kunnen jullie elkaar in bubbels zetten en zien wanneer de ander vrij is.</Text>
        <Button label="Accepteer" onPress={accept} loading={busy} />
        <Button label="Nu niet" kind="quiet" onPress={() => router.replace('/')} />
      </>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Scene variant="dusk" height={260}>
        <View style={{ paddingTop: 50, paddingHorizontal: 26, alignItems: 'flex-start' }}>
          <Note text="moments" rotate={-4} style={{ position: 'relative' }} textStyle={st.logo} />
          <Text style={st.tagline}>een uitnodiging</Text>
        </View>
      </Scene>
      <View style={st.sheet}>{renderBody()}</View>
    </View>
  );
}

const st = StyleSheet.create({
  logo: { fontFamily: fonts.serifBoldItalic, fontSize: 40, lineHeight: 44, color: colors.ink, letterSpacing: -1, paddingHorizontal: 4 },
  tagline: { fontFamily: fonts.hand, fontSize: 24, color: colors.inkSoft, marginTop: 18 },
  // Vel briefpapier, zoals op het loginscherm.
  sheet: {
    marginTop: -26,
    marginHorizontal: 14,
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 24,
    gap: 14,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  title: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: colors.ink, letterSpacing: -0.8 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.inkSoft, marginBottom: 6 },
});
