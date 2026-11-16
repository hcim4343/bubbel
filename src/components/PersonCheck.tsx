/**
 * PersonCheck.tsx – één persoon in een lijst die je kunt aan- of uitvinken.
 *
 * Gebruikt bij:
 * - een bubbel samenstellen (wie zit erin?)
 * - een moment delen (wie krijgt het? uitvinken = krijgt het niet)
 */
import Feather from '@expo/vector-icons/Feather';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../lib/theme';

export function PersonCheck({
  name,
  checked,
  onToggle,
  note,
}: {
  name: string;
  checked: boolean;
  onToggle: () => void;
  note?: string; // kleine uitleg rechts, bv. "krijgt het niet"
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={name}
      style={({ pressed }) => [st.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      {/* Rond "avatar"-bolletje met de eerste letter van de naam */}
      <View style={[st.avatar, !checked && st.avatarOff]}>
        <Text style={st.initial}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      {/* Uitgevinkte namen worden doorgestreept en vager */}
      <Text style={[st.name, !checked && st.nameOff]} numberOfLines={1}>
        {name}
      </Text>
      {note && !checked ? <Text style={st.note}>{note}</Text> : null}
      {/* Het vinkje */}
      <View style={[st.box, checked && st.boxOn]}>{checked ? <Feather name="check" size={16} color={colors.paper} /> : null}</View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.sun,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOff: { backgroundColor: colors.paperDeep },
  initial: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  name: { flex: 1, fontFamily: fonts.serif, fontSize: 18, color: colors.ink },
  nameOff: { color: colors.faint, textDecorationLine: 'line-through' },
  note: { fontFamily: fonts.hand, fontSize: 18, color: colors.inkSoft },
  box: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.clay, borderColor: colors.clay },
});
