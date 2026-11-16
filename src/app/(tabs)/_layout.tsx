/**
 * (tabs)/_layout.tsx – de navigatie onderaan de app, voor wie ingelogd is.
 *
 * Vier tabbladen (elk een bestand in deze map):
 * - index.tsx    "home"     wat er met jou gedeeld is
 * - share.tsx    "delen"    zelf een moment delen met je bubbels (de ronde knop in het midden)
 * - bubbles.tsx  "bubbels"  vrienden uitnodigen en je bubbels maken en beheren
 * - me.tsx       "ik"       je account
 *
 * De gegevens (vrienden, bubbels, momenten) komen uit <DataProvider> in src/app/_layout.tsx.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import React, { useEffect } from 'react';
import { TabBar } from '../../components/TabBar';
import { PENDING_INVITE_KEY } from '../../lib/data';
import { colors } from '../../lib/theme';

export default function TabsLayout() {
  // Opende je een invite link terwijl je nog niet ingelogd was? Dan staat die code klaar.
  // Deze layout verschijnt pas als je volledig ingelogd bent; dan tonen we die uitnodiging alsnog.
  // (In src/app/_layout.tsx zou het te vroeg zijn: dan stuurt de route guard je nog naar "/".)
  useEffect(() => {
    AsyncStorage.getItem(PENDING_INVITE_KEY).then(async (code) => {
      if (!code) return;
      await AsyncStorage.removeItem(PENDING_INVITE_KEY);
      router.push({ pathname: '/invite/[code]', params: { code } });
    });
  }, []);

  return (
    <Tabs
      // Onze eigen tabbalk in plaats van de standaard (zie components/TabBar.tsx).
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.paper } }}
    >
      {/* De volgorde hier is de volgorde in de tabbalk. */}
      <Tabs.Screen name="index" options={{ title: 'home' }} />
      <Tabs.Screen name="share" options={{ title: 'delen' }} />
      <Tabs.Screen name="bubbles" options={{ title: 'bubbels' }} />
      <Tabs.Screen name="me" options={{ title: 'ik' }} />
    </Tabs>
  );
}
