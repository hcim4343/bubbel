/**
 * me.tsx – het tabblad "ik" (route "/me").
 *
 * Toont je account, laat je gebruikersnaam en wachtwoord wijzigen (via "✎ wijzig")
 * en je kunt hier uitloggen.
 *
 * Alleen bereikbaar als je ingelogd bent (zie de route guard in src/app/_layout.tsx).
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EditAccount } from '../../components/EditAccount';
import { Note, Scene } from '../../components/Scene';
import { Button } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { colors, fonts } from '../../lib/theme';

export default function MeScreen() {
  const { user, logOut } = useAuth();
  const insets = useSafeAreaInsets(); // ruimte voor notch/statusbalk en navigatiebalk
  const [editing, setEditing] = useState(false); // is het wijzig-formulier open?
  const [saved, setSaved] = useState(false); // toon "opgeslagen ✓" na een geslaagde wijziging
  // Kan heel kort gebeuren tijdens het uitloggen, vóór de app naar /login springt.
  if (!user) return null;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 36 }}
      keyboardShouldPersistTaps="handled" // tikken op knoppen werkt ook als het toetsenbord open is
    >
      {/* Bovenaan: het landschap met de titel en een begroeting */}
      <Scene variant="afternoon" height={300 + insets.top}>
        <View style={{ paddingTop: insets.top + 34, paddingHorizontal: 26, alignItems: 'flex-start' }}>
          {/* De titel van de app, opgeplakt als een briefje */}
          <Note text="moments" rotate={-4} style={{ position: 'relative' }} textStyle={st.logo} />
          <Text style={st.hey}>Hey {user.username},</Text>
          <Text style={st.sub}>fijn dat je er bent.</Text>
        </View>
      </Scene>

      <View style={{ paddingHorizontal: 26, gap: 22 }}>
        {editing ? (
          // Wijzig-formulier, op de plaats van de accountkaart.
          <EditAccount
            onDone={(didSave) => {
              setEditing(false);
              setSaved(didSave);
            }}
          />
        ) : (
          // Accountkaart: je gegevens + de knop om ze te wijzigen.
          <View style={st.card}>
            <View style={st.cardHead}>
              <Text style={st.cardLabel}>jouw account</Text>
              <Pressable
                onPress={() => {
                  setSaved(false);
                  setEditing(true);
                }}
                accessibilityRole="button"
                hitSlop={10} // maakt het aantikbare vlak iets groter dan de knop zelf
                style={st.edit}
              >
                <Text style={st.editText}>✎ wijzig</Text>
              </Pressable>
            </View>
            <Row k="Gebruikersnaam" v={user.username} />
            {/* Het wachtwoord zelf kennen we niet (alleen de hash), dus tonen we puntjes */}
            <Row k="Wachtwoord" v="••••••••" />
            <Row k="Gsm-nummer" v={user.phone} />
            {saved ? <Text style={st.saved}>opgeslagen ✓</Text> : null}
          </View>
        )}
        {/* Tijdens het wijzigen verbergen we de rest, zodat de aandacht op het formulier ligt */}
        {!editing ? (
          <Button label="Log uit" kind="quiet" onPress={logOut} />
        ) : null}
      </View>
    </ScrollView>
  );
}

/** Eén regel op de accountkaart: een klein label (`k`) met daaronder de waarde (`v`). */
function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={st.row}>
      <Text style={st.k}>{k}</Text>
      <Text style={st.v}>{v}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  logo: { fontFamily: fonts.serifBoldItalic, fontSize: 40, lineHeight: 44, color: colors.ink, letterSpacing: -1, paddingHorizontal: 4 },
  hey: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 38, color: colors.ink, letterSpacing: -1, marginTop: 18 },
  sub: { fontFamily: fonts.hand, fontSize: 28, color: colors.clay, marginTop: 2 },
  // Accountkaart: een vel papier met een zachte schaduw.
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 20,
    gap: 12,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardLabel: { fontFamily: fonts.hand, fontSize: 24, color: colors.clay },
  // "✎ wijzig"-knop: klein, rond, met een rand.
  edit: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  editText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  row: { borderBottomWidth: 1, borderBottomColor: colors.paperDeep, paddingBottom: 8 },
  k: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft },
  v: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginTop: 2 },
  saved: { fontFamily: fonts.hand, fontSize: 22, color: colors.moss },
});
