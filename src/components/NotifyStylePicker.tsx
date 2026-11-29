/**
 * NotifyStylePicker.tsx – kies hoe een melding klinkt en eruitziet:
 * een geluid (met voorbeeld), een kleur, en eventueel "stil".
 *
 * Gebruikt voor de standaardinstelling (tabblad "ik") en per bubbel (bubbels-tabblad).
 */
import Feather from '@expo/vector-icons/Feather';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { NotifyStyle, useNotifications } from '../lib/notifications';
import { NOTIFY_COLORS, SOUNDS } from '../lib/sounds';
import { colors, fonts } from '../lib/theme';
import { Chip } from './ui';

export function NotifyStylePicker({
  value,
  onChange,
  allowSilent = true,
}: {
  value: NotifyStyle;
  onChange: (s: NotifyStyle) => void;
  allowSilent?: boolean; // "stil" aanbieden (per bubbel wel, als standaard ook)
}) {
  const { preview } = useNotifications();

  return (
    <View style={{ gap: 12, opacity: value.silent ? 0.5 : 1 }}>
      {/* Geluid: tik op een geluid om het te kiezen én te horen */}
      <View>
        <Text style={st.small}>geluid</Text>
        <View style={st.wrap}>
          {SOUNDS.map((s) => (
            <Chip
              key={s.id}
              label={s.id === 'standaard' ? 'standaard' : `♪ ${s.label}`}
              selected={value.sound === s.id}
              onPress={() => {
                onChange({ ...value, sound: s.id, silent: false });
                preview(s.id);
              }}
            />
          ))}
        </View>
      </View>

      {/* Kleur: rondjes om aan te tikken */}
      <View>
        <Text style={st.small}>kleur{Platform.OS === 'android' ? '' : ' (zichtbaar op Android)'}</Text>
        <View style={st.wrap}>
          {NOTIFY_COLORS.map((c) => {
            const on = value.color === c.hex;
            return (
              <Pressable
                key={c.id}
                onPress={() => onChange({ ...value, color: c.hex, silent: false })}
                accessibilityRole="button"
                accessibilityLabel={`kleur ${c.id}`}
                accessibilityState={{ selected: on }}
                style={[st.dot, { backgroundColor: c.hex }, on && st.dotOn]}
              >
                {on ? <Feather name="check" size={16} color="#fff" /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Stil: geen melding, je ziet het moment wel in de app */}
      {allowSilent ? (
        <Pressable
          onPress={() => onChange({ ...value, silent: !value.silent })}
          accessibilityRole="switch"
          accessibilityState={{ checked: value.silent }}
          style={st.silentRow}
        >
          <Feather name={value.silent ? 'bell-off' : 'bell'} size={18} color={colors.ink} />
          <Text style={st.silentText}>{value.silent ? 'stil: geen meldingen' : 'meldingen aan'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  small: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dotOn: { borderWidth: 3, borderColor: colors.ink }, // gekozen kleur: dikke rand + vinkje
  silentRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  silentText: { fontFamily: fonts.hand, fontSize: 21, color: colors.ink },
});
