/**
 * TimeWheel.tsx – een tijdkiezer met twee draaiwieltjes (uur : minuut),
 * zoals bij een wekker op een Android-gsm.
 *
 * Dichtgeklapt zie je enkel de tijd (bv. "17:30"); tik erop om de wieltjes te openen.
 * Je scrolt een wieltje omhoog of omlaag; het getal in de gemarkeerde strook
 * in het midden is de gekozen waarde. Tikken op een getal draait er ook naartoe.
 * Gebouwd met gewone ScrollViews, zodat het op web en Android hetzelfde werkt.
 *
 * De waarde is een tijd in minuten sinds middernacht (bv. 870 = 14:30).
 */
import Feather from '@expo/vector-icons/Feather';
import React, { useEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../lib/theme';

const ITEM_H = 44; // hoogte van één getal in het wieltje
const VISIBLE = 5; // aantal zichtbare getallen (het middelste is gekozen)
const PAD = ITEM_H * Math.floor(VISIBLE / 2); // lege ruimte boven en onder, zodat het eerste/laatste getal in het midden kan

const HOURS = Array.from({ length: 24 }, (_, i) => i); // 0..23
const MINUTES = Array.from({ length: 60 }, (_, i) => i); // 0..59

/**
 * Eén draaiwieltje.
 * - `values`: de getallen in het wieltje
 * - `value`: het gekozen getal
 * - `onChange`: wordt aangeroepen als het wieltje tot stilstand komt op een ander getal
 */
function Wheel({ values, value, onChange }: { values: number[]; value: number; onChange: (v: number) => void }) {
  const ref = useRef<ScrollViewInstance>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const index = Math.max(0, values.indexOf(value));

  // Als de waarde van buitenaf verandert (bv. formulier leeggemaakt), het wieltje meedraaien.
  useEffect(() => {
    ref.current?.scrollTo({ y: index * ITEM_H, animated: true });
  }, [index]);

  // Opruimen als het wieltje verdwijnt.
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  /** Kiest het getal dat het dichtst bij het midden staat en "klikt" het wieltje daar vast. */
  const settle = (y: number) => {
    const i = Math.min(values.length - 1, Math.max(0, Math.round(y / ITEM_H)));
    ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
    if (values[i] !== value) onChange(values[i]);
  };

  /** Tijdens het scrollen: wachten tot het wieltje even stilstaat en dan vastklikken. */
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => settle(y), 120);
  };

  return (
    <ScrollView
      ref={ref}
      style={{ height: ITEM_H * VISIBLE }}
      contentContainerStyle={{ paddingVertical: PAD }}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM_H} // laat het wieltje per getal "klikken"
      decelerationRate="fast"
      nestedScrollEnabled // nodig op Android: een scrollend wieltje in een scrollende pagina
      scrollEventThrottle={16}
      onScroll={onScroll}
      // Bij het eerste tonen meteen naar de gekozen waarde springen.
      onLayout={() => ref.current?.scrollTo({ y: index * ITEM_H, animated: false })}
    >
      {values.map((v, i) => {
        const distance = Math.abs(i - index); // hoe ver van het gekozen getal
        return (
          <Pressable key={v} onPress={() => settle(i * ITEM_H)} style={st.item} accessibilityRole="button">
            <Text
              style={[
                st.num,
                // Gekozen getal groot en donker; verder weg steeds kleiner en vager.
                distance === 0 ? st.numOn : { opacity: distance === 1 ? 0.45 : 0.2 },
              ]}
            >
              {String(v).padStart(2, '0')}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Tijdkiezer uur : minuut.
 * Toont gewoon de tijd (bv. "17:30"). Tik erop en de draaiwieltjes klappen open;
 * met "klaar" (of nog eens op de tijd tikken) gaan ze weer dicht.
 * - `value`: gekozen tijd in minuten sinds middernacht
 * - `onChange`: nieuwe tijd in minuten sinds middernacht
 * - `label`: klein opschrift erboven, bv. "tot" of "vanaf"
 */
export function TimeWheel({ value, onChange, label }: { value: number; onChange: (minutes: number) => void; label?: string }) {
  const [open, setOpen] = useState(false); // staan de wieltjes open?
  const h = Math.floor(value / 60);
  const m = value % 60;
  const text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  return (
    <View style={{ flex: 1 }}>
      {label ? <Text style={st.label}>{label}</Text> : null}

      {/* De tijd zelf: tikken opent of sluit de wieltjes */}
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'tijd'} ${text}, tik om te wijzigen`}
        style={({ pressed }) => [st.time, open && st.timeOpen, { opacity: pressed ? 0.75 : 1 }]}
      >
        <Feather name="clock" size={18} color={open ? colors.clay : colors.inkSoft} />
        <Text style={st.timeText}>{text}</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkSoft} />
      </Pressable>

      {open ? (
        <View style={[st.card, { marginTop: 8 }]}>
          {/* De gemarkeerde strook in het midden, achter de getallen */}
          <View pointerEvents="none" style={st.band} />
          <View style={st.row}>
            <View style={{ flex: 1 }}>
              <Wheel values={HOURS} value={h} onChange={(nh) => onChange(nh * 60 + m)} />
            </View>
            <Text style={st.colon}>:</Text>
            <View style={{ flex: 1 }}>
              <Wheel values={MINUTES} value={m} onChange={(nm) => onChange(h * 60 + nm)} />
            </View>
          </View>
          <Pressable onPress={() => setOpen(false)} style={st.done} accessibilityRole="button">
            <Text style={st.doneText}>klaar</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  label: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft, marginBottom: 6 },
  // De dichtgeklapte tijd: een knop met klokje, tijd en pijltje.
  time: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFBF3',
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  timeOpen: { borderColor: colors.clay },
  timeText: { fontFamily: fonts.serifBold, fontSize: 24, color: colors.ink, letterSpacing: 0.5 },
  done: { alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.paperDeep },
  doneText: { fontFamily: fonts.hand, fontSize: 22, color: colors.clay },
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  // Strook achter het gekozen getal, met dunne lijntjes boven en onder (zoals bij een wekker).
  band: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: PAD,
    height: ITEM_H,
    backgroundColor: '#FFF1CC',
    borderRadius: 10,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: colors.sun,
  },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  numOn: { fontFamily: fonts.serifBold, fontSize: 28, color: colors.ink },
  colon: { fontFamily: fonts.serifBold, fontSize: 28, color: colors.ink, marginHorizontal: 2, marginBottom: 4 },
});
