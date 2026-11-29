/**
 * MomentCard.tsx – één moment van een vriend op de homepagina.
 *
 * Ziet eruit als een kaartje/briefje: wie, waar die zin in heeft, wanneer, en
 * eventueel waar. Je kunt met een emoji reageren; die reactie ziet alleen de deler,
 * andere vrienden niet. Onderaan twee knoppen om meteen contact op te nemen:
 * bellen of WhatsApp. De app zelf heeft bewust geen chat of "gezien door".
 */
import Feather from '@expo/vector-icons/Feather';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { User } from '../lib/auth';
import type { Moment } from '../lib/data';
import { emojisFor, feelingsOf, feelingText, REACTIONS } from '../lib/feelings';
import { colors, fonts } from '../lib/theme';
import { describeTime, hasStarted } from '../lib/time';

/** Opent de telefoon-app met het nummer al ingevuld. */
function call(person: User) {
  Linking.openURL(`tel:${person.phone}`).catch(() => {});
}

/** Opent WhatsApp met een gesprek met deze persoon en een voorgesteld berichtje. */
function whatsapp(person: User, moment: Moment) {
  const digits = person.phone.replace(/[^\d]/g, ''); // wa.me wil enkel cijfers, zonder +
  const text = encodeURIComponent(`Hey ${person.username}! Ik zag je moment. Zin in ${feelingText(feelingsOf(moment))}? 🙌`);
  Linking.openURL(`https://wa.me/${digits}?text=${text}`).catch(() => {});
}

export function MomentCard({
  moment,
  person,
  now,
  index = 0,
  myReaction,
  onReact,
  onContact,
}: {
  moment: Moment;
  person: User; // wie het moment deelt
  now: number; // huidige tijd, om te weten of het al begonnen is
  index?: number; // positie in de lijst; gebruikt om de kaartjes afwisselend scheef te leggen
  myReaction?: string; // jouw huidige reactie op dit moment, als je er een gaf
  onReact: (emoji: string | null) => void; // reactie geven, wijzigen of (met null) weghalen
  // Wordt aangeroepen als je op Bel of WhatsApp tikt, zodat de deler een plek kan aftellen.
  onContact: (via: 'call' | 'whatsapp') => void;
}) {
  const live = hasStarted(moment, now);
  const feelings = feelingsOf(moment); // één of meer gevoelens, bv. ["drinks", "eten"]
  const tilt = index % 2 === 0 ? -0.7 : 0.7; // licht scheef, zoals briefjes op een prikbord

  return (
    <View style={[st.card, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={st.top}>
        {/* Rond "zonnetje" met de emoji('s) van de gevoelens */}
        <View style={st.sun}>
          <Text style={{ fontSize: feelings.length > 1 ? 17 : 26 }}>{emojisFor(feelings)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.who}>{person.username} heeft zin in</Text>
          <Text style={st.feeling}>{feelingText(feelings)}</Text>
        </View>
      </View>

      {/* Optionele extra info, als een citaatje met een gele streep (bv. "ik zit met iets en wil erover praten") */}
      {moment.note ? (
        <View style={st.note}>
          <Text style={st.noteText}>“{moment.note}”</Text>
        </View>
      ) : null}

      {/* Wanneer, met een groen bolletje als het al bezig is */}
      <View style={st.metaRow}>
        {live ? <View style={st.liveDot} /> : <Feather name="clock" size={14} color={colors.inkSoft} />}
        <Text style={st.meta}>{describeTime(moment)}</Text>
      </View>
      {moment.place ? (
        <View style={st.metaRow}>
          <Feather name="map-pin" size={14} color={colors.inkSoft} />
          <Text style={st.meta}>{moment.place}</Text>
        </View>
      ) : null}

      {/* Reageren met een emoji. Nog eens tikken op je gekozen emoji haalt je reactie weg. */}
      <View style={st.reactRow}>
        {REACTIONS.map((e) => {
          const chosen = myReaction === e;
          return (
            <Pressable
              key={e}
              onPress={() => onReact(chosen ? null : e)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              accessibilityLabel={`Reageer met ${e}`}
              style={({ pressed }) => [st.reactBtn, chosen && st.reactBtnOn, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}
            >
              <Text style={{ fontSize: 20 }}>{e}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={st.reactHint}>
        {myReaction ? `je reageerde met ${myReaction}, alleen ${person.username} ziet dat` : `alleen ${person.username} ziet je reactie`}
      </Text>

      {/* Contact opnemen gebeurt buiten de app */}
      <View style={st.actions}>
        <Pressable onPress={() => {
            onContact('call');
            call(person);
          }} style={[st.action, st.actionQuiet]} accessibilityRole="button">
          <Feather name="phone" size={17} color={colors.ink} />
          <Text style={[st.actionText, { color: colors.ink }]}>Bel</Text>
        </Pressable>
        <Pressable onPress={() => {
            onContact('whatsapp');
            whatsapp(person, moment);
          }} style={[st.action, st.actionMain]} accessibilityRole="button">
          <Feather name="message-circle" size={17} color={colors.paper} />
          <Text style={st.actionText}>WhatsApp</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  // Het kaartje: papier met een zachte schaduw.
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 18,
    marginBottom: 18,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.13,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  top: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  sun: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.sun,
    alignItems: 'center',
    justifyContent: 'center',
  },
  who: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  feeling: { fontFamily: fonts.serifBoldItalic, fontSize: 30, lineHeight: 34, color: colors.ink, letterSpacing: -0.6 },
  note: { marginTop: 12, borderLeftWidth: 3, borderLeftColor: colors.sun, paddingLeft: 12, paddingVertical: 2 },
  noteText: { fontFamily: fonts.serifItalic, fontSize: 16, lineHeight: 22, color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.moss },
  meta: { fontFamily: fonts.hand, fontSize: 21, color: colors.ink },
  // Emoji-reacties
  reactRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  reactBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperDeep,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  reactBtnOn: { backgroundColor: '#FFF1CC', borderColor: colors.sun }, // gekozen emoji: geel omrand
  reactHint: { fontFamily: fonts.hand, fontSize: 17, color: colors.inkSoft, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingVertical: 12,
  },
  actionQuiet: { borderWidth: 1.5, borderColor: colors.ink },
  actionMain: { backgroundColor: colors.clay },
  actionText: { fontFamily: fonts.serifBoldItalic, fontSize: 17, color: colors.paper },
});
