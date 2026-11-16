/**
 * Page.tsx – gedeelde opbouw voor de tabbladen (home, delen, bubbels).
 *
 * Bovenaan een kleiner landschap met het "moments"-briefje, daaronder op het
 * papier een grote titel en een handgeschreven ondertitel, en dan de inhoud.
 * Optioneel: naar beneden vegen om te verversen (`onRefresh`).
 */
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../lib/theme';
import { Note, Scene } from './Scene';

export function Page({
  title,
  subtitle,
  variant = 'afternoon',
  onRefresh,
  children,
}: {
  title: string;
  subtitle?: string;
  variant?: 'afternoon' | 'dusk';
  onRefresh?: () => Promise<void> | void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled" // knoppen blijven werken als het toetsenbord open is
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.clay}
            colors={[colors.clay]} // kleur van het draaiende icoontje op Android
            onRefresh={async () => {
              setRefreshing(true);
              await onRefresh();
              setRefreshing(false);
            }}
          />
        ) : undefined
      }
    >
      {/* Kleiner landschap dan op het loginscherm, zodat de inhoud snel in beeld komt */}
      <Scene variant={variant} height={170 + insets.top}>
        <View style={{ paddingTop: insets.top + 26, paddingHorizontal: 22, alignItems: 'flex-start' }}>
          <Note text="moments" rotate={-4} style={{ position: 'relative' }} textStyle={st.logo} />
        </View>
      </Scene>

      <View style={{ paddingHorizontal: 22 }}>
        <Text style={st.title}>{title}</Text>
        {subtitle ? <Text style={st.subtitle}>{subtitle}</Text> : null}
        <View style={{ marginTop: 22 }}>{children}</View>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  logo: { fontFamily: fonts.serifBoldItalic, fontSize: 30, lineHeight: 34, color: colors.ink, letterSpacing: -0.8, paddingHorizontal: 2 },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: colors.ink, letterSpacing: -1, marginTop: -6 },
  subtitle: { fontFamily: fonts.hand, fontSize: 23, lineHeight: 25, color: colors.clay, marginTop: 4 },
});
