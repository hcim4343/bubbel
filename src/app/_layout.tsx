/**
 * _layout.tsx – de "schil" rond de hele app (Expo Router laadt dit bestand eerst).
 *
 * Doet drie dingen:
 * 1. Laadt de lettertypes; tot die klaar zijn tonen we een laadicoontje.
 * 2. Zet <AuthProvider>, <DataProvider> en <NotificationsProvider> rond alles, zodat elk
 *    scherm useAuth(), useData() en useNotifications() kan gebruiken.
 * 3. Bepaalt welke schermen je mag zien (de "route guard"):
 *    - ingelogd    → alleen de tabbladen in de map (tabs)/ (home, delen, bubbels, ik)
 *    - uitgelogd   → alleen `login` en `register`
 *    - altijd      → `invite/[code]`, het scherm achter een invite link
 *    Na inloggen of uitloggen springt de app daardoor vanzelf naar het juiste scherm.
 *
 * Elk bestand in src/app/ is automatisch een scherm; de bestandsnaam is de route
 * (login.tsx = "/login", register.tsx = "/register"). Een map tussen haakjes, zoals
 * (tabs), telt niet mee in de route: (tabs)/index.tsx is gewoon "/".
 */
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { AuthProvider, useAuth } from '../lib/auth';
import { DataProvider } from '../lib/data';
import { NotificationsProvider } from '../lib/notifications';
import { colors, fontFiles } from '../lib/theme';

/** Eenvoudig laadscherm: een draaiend icoontje in het midden. */
function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
      <ActivityIndicator color={colors.clay} />
    </View>
  );
}

/** De schermen van de app, afgeschermd op basis van of je ingelogd bent. */
function Routes() {
  const { ready, user } = useAuth();

  // Bij het opstarten weten we heel even nog niet of je ingelogd bent.
  if (!ready) return <Loading />;
  return (
    // Stack = schermen die op elkaar gestapeld worden. Geen standaard titelbalk,
    // en een zachte vervaging (fade) bij het wisselen van scherm.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper }, animation: 'fade' }}>
      {/* Alleen bereikbaar als je ingelogd bent: de app met tabbladen */}
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      {/* Alleen bereikbaar als je NIET ingelogd bent */}
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack.Protected>
      {/* Altijd bereikbaar: een geopende invite link (werkt ingelogd én uitgelogd) */}
      <Stack.Screen name="invite/[code]" />
    </Stack>
  );
}

export default function RootLayout() {
  // Laadt de lettertypebestanden uit theme.ts. `fontsLoaded` wordt true als ze klaar zijn.
  const [fontsLoaded] = useFonts(fontFiles);

  return (
    <AuthProvider>
      {/* Vrienden, bubbels en momenten; staat hier zodat ook het invite-scherm erbij kan */}
      <DataProvider>
      {/* Meldingen bij nieuwe momenten + je meldingsinstellingen */}
      <NotificationsProvider>
      {/* Donkere icoontjes in de statusbalk (klok, batterij), want onze achtergrond is licht */}
      <StatusBar style="dark" />
      {/* Op web: houd de app smal (max. 480px) en gecentreerd, zoals een telefoon,
          met een zandkleurige rand op brede schermen. */}
      <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? colors.paperDeep : colors.paper }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: colors.paper, overflow: 'hidden' }}>
          {fontsLoaded ? <Routes /> : <Loading />}
        </View>
      </View>
      </NotificationsProvider>
      </DataProvider>
    </AuthProvider>
  );
}
