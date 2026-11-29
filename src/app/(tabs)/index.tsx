/**
 * (tabs)/index.tsx – de homepagina (route "/"): wat er met jou gedeeld is.
 *
 * Toont de actieve momenten van mensen die jou in een van hun bubbels hebben
 * gezet, gesorteerd op tijd (wie het eerst vrij is, staat bovenaan).
 * Bovenaan staan je eigen momenten (het kunnen er meerdere zijn), elk met een knop
 * "geregeld", de emoji-reacties van je vrienden en (als je een aantal koos) hoeveel
 * plekken er nog vrij zijn. Alleen jij ziet die reacties en dat aantal.
 * Op de momenten van anderen kun je zelf met een emoji reageren.
 * Naar beneden vegen ververst de lijst.
 */
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MomentCard } from '../../components/MomentCard';
import { Page } from '../../components/Page';
import { Button } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { spotsLeft, useData } from '../../lib/data';
import { emojisFor, feelingsOf, feelingText } from '../../lib/feelings';
import { colors, fonts } from '../../lib/theme';
import { describeTime } from '../../lib/time';

export default function HomeScreen() {
  const { user } = useAuth();
  const { feed, myMoments, personById, now, reload, endMyMoment, react, myReactionTo, recordContact } = useData();

  // Telkens je naar dit tabblad gaat, opnieuw inlezen: misschien deelde iemand intussen iets.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <Page title={`Hey ${user?.username ?? ''},`} subtitle="wie is er vandaag vrij?" onRefresh={reload}>
      {/* Je eigen momenten (je kunt er meerdere tegelijk delen), elk met een knop "geregeld" */}
      {myMoments.length ? (
        <View style={{ marginBottom: 22, gap: 12 }}>
          <Text style={st.mineHeading}>jij deelt nu</Text>
          {myMoments.map((m) => {
            const fs = feelingsOf(m);
            const left = spotsLeft(m); // null = geen aantal gekozen
            return (
              <View key={m.id}>
                <View style={st.mine}>
                  <Text style={{ fontSize: 20 }}>{emojisFor(fs)}</Text>
                  <Text style={[st.mineText, { flex: 1 }]} numberOfLines={2}>
                    {feelingText(fs)} · {describeTime(m)}
                  </Text>
                  {/* "geregeld": je hebt afgesproken, dit moment mag weg */}
                  <Pressable onPress={() => endMyMoment(m.id)} style={st.done} accessibilityRole="button" hitSlop={8}>
                    <Text style={st.doneText}>geregeld ✓</Text>
                  </Pressable>
                </View>

                {/* Plekken: hoeveel mensen nog kunnen aansluiten (alleen jij ziet dit) */}
                {left !== null ? (
                  <Text style={[st.spots, left === 0 && { color: colors.moss }]}>
                    {left === 0
                      ? `vol! ${m.spots} van ${m.spots} namen contact op 🎉`
                      : `nog ${left} van ${m.spots} ${m.spots === 1 ? 'plek' : 'plekken'} vrij`}
                  </Text>
                ) : null}

                {/* Reacties van vrienden op dit moment: alleen jij ziet ze. Geen reacties = niets tonen. */}
                {m.reactions?.length ? (
                  <View style={st.reactions}>
                    {m.reactions.map((r) => (
                      <View key={r.userId} style={st.reaction}>
                        <Text style={{ fontSize: 16 }}>{r.emoji}</Text>
                        <Text style={st.reactionName}>{personById(r.userId)?.username ?? 'iemand'}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {feed.length === 0 ? (
        // Geen lege lijst, maar een uitnodiging om zelf iets te delen.
        <View style={st.empty}>
          <Text style={st.emptyTitle}>Rustig vandaag.</Text>
          <Text style={st.emptyText}>Niemand deelde al iets met jou. Zin in iets? Deel zelf een moment.</Text>
          <Button label="Deel een moment" onPress={() => router.navigate('/share')} />
        </View>
      ) : (
        feed.map((m, i) => {
          const person = personById(m.authorId);
          // Kan gebeuren als een account intussen verdwenen is; dan slaan we het over.
          return person ? (
            <MomentCard
              key={m.id}
              moment={m}
              person={person}
              now={now}
              index={i}
              myReaction={myReactionTo(m)}
              onReact={(emoji) => react(m.id, emoji)}
              onContact={(via) => recordContact(m.id, via)}
            />
          ) : null;
        })
      )}

      {/* Herinnering aan het principe: stilte betekent niets */}
      <Text style={st.footnote}>Niemand ziet wie wat bekeken heeft.</Text>
    </Page>
  );
}

const st = StyleSheet.create({
  // Balk met je eigen moment.
  mine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.paperDeep,
    borderRadius: 999,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 8,
  },
  // Reacties op je eigen moment, als kleine labeltjes onder de balk.
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingHorizontal: 8 },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF1CC',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  reactionName: { fontFamily: fonts.hand, fontSize: 18, color: colors.ink },
  spots: { fontFamily: fonts.hand, fontSize: 19, color: colors.clay, marginTop: 6, paddingHorizontal: 12 },
  mineHeading: { fontFamily: fonts.hand, fontSize: 22, color: colors.clay, marginBottom: -4 },
  mineText: { fontFamily: fonts.serif, fontSize: 16, color: colors.ink },
  done: { backgroundColor: colors.moss, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  doneText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.paper },
  // Lege toestand
  empty: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 22,
    gap: 10,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink, letterSpacing: -0.6 },
  emptyText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.inkSoft, marginBottom: 8 },
  footnote: { fontFamily: fonts.hand, fontSize: 19, lineHeight: 21, color: colors.inkSoft, textAlign: 'center', marginTop: 22 },
});
