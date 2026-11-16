/**
 * TabBar.tsx – de navigatiebalk onderaan, in de stijl van de app.
 *
 * Een strook papier met vier knoppen. "delen" is een ronde terracotta knop
 * die iets boven de balk uitsteekt, omdat dat de belangrijkste actie is.
 * Het actieve tabblad krijgt een handgeschreven streepje eronder.
 */
import Feather from '@expo/vector-icons/Feather';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../lib/theme';

/** Icoon (uit de Feather-set) per tabblad. De namen zijn de bestandsnamen in src/app/(tabs). */
const ICONS: Record<string, React.ComponentProps<typeof Feather>['name']> = {
  index: 'sun',
  bubbles: 'users',
  me: 'user',
};

export function TabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets(); // ruimte voor de navigatiebalk van de telefoon

  return (
    <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const label = descriptors[route.key]?.options.title ?? route.name;
        const go = () => {
          if (!focused) navigateToTab(route.key);
        };

        // De middelste knop: "delen".
        if (route.name === 'share') {
          return (
            <Pressable key={route.key} onPress={go} accessibilityRole="tab" accessibilityLabel="Moment delen" style={st.item}>
              <View style={[st.shareBtn, focused && { backgroundColor: colors.clayDeep }]}>
                <Feather name="plus" size={28} color={colors.paper} />
              </View>
              <Text style={[st.label, focused && st.labelOn]}>{label}</Text>
            </Pressable>
          );
        }

        // Gewone knop met icoon en label.
        return (
          <Pressable
            key={route.key}
            onPress={go}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            style={st.item}
          >
            <Feather name={ICONS[route.name] ?? 'circle'} size={22} color={focused ? colors.clay : colors.inkSoft} />
            <Text style={[st.label, focused && st.labelOn]}>{label}</Text>
            {/* Handgeschreven streepje onder het actieve tabblad */}
            {focused ? <View style={st.underline} /> : <View style={st.underlineSpace} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#FFFBF3',
    borderTopWidth: 1,
    borderTopColor: colors.paperDeep,
    paddingTop: 8,
    paddingHorizontal: 6,
    // Zachte schaduw naar boven, alsof de balk een strook papier is.
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -3 },
    elevation: 8,
  },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkSoft },
  labelOn: { color: colors.clay },
  underline: { width: 18, height: 3, borderRadius: 2, backgroundColor: colors.clay, marginTop: 2, transform: [{ rotate: '-3deg' }] },
  underlineSpace: { height: 5 },
  // Ronde "delen"-knop die boven de balk uitsteekt.
  shareBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.clay,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 4,
    borderColor: '#FFFBF3',
  },
});
