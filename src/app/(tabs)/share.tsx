/**
 * (tabs)/share.tsx – een moment delen met je bubbels (route "/share").
 *
 * In vier stappen, van boven naar onder:
 * 1. Waar heb je zin in?   één of meer gevoelens/activiteiten, en/of vrije tekst
 *    + Extra info          optioneel, bv. bij "need a talk": dat je over een probleem wilt praten
 * 2. Wanneer?              nu (optioneel tot een tijd die je kiest), vanaf een tijd, of tussen twee tijden
 *                          (altijd vandaag)
 * 3. Waar?                 optioneel, vrije tekst
 * 4. Met wie?              één of meer van je bubbels. Per aangevinkte bubbel zie je wie
 *                          erin zit, standaard allemaal aangevinkt. Vink iemand uit en die
 *                          krijgt het moment niet (geen melding, en het staat niet op zijn home).
 * Daarna "Deel moment". Je kunt meerdere momenten tegelijk delen: je vorige
 * momenten blijven gewoon staan.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Page } from '../../components/Page';
import { PersonCheck } from '../../components/PersonCheck';
import { TimeWheel } from '../../components/TimeWheel';
import { Button, Chip, Field, SectionTitle } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useData } from '../../lib/data';
import { FEELINGS, feelingText, noteHintFor } from '../../lib/feelings';
import { colors, fonts } from '../../lib/theme';
import { buildTimes, describeTime, minutesOfDay, roundUp, TimeMode } from '../../lib/time';

const LAST_MINUTE = 23 * 60 + 59; // 23:59, het laatste moment van vandaag

export default function ShareScreen() {
  const { user } = useAuth();
  // `now` komt uit useData (wordt elke 30 s bijgewerkt), zodat we de klok niet tijdens het tekenen lezen.
  const { myBubbles, myMoments, shareMoment, now, personById } = useData();
  const nowMin = minutesOfDay(now); // huidige tijd in minuten sinds middernacht

  // Keuzes in het formulier. Tijden zijn minuten sinds middernacht (bv. 870 = 14:30).
  const [picked, setPicked] = useState<string[]>([]); // aangevinkte gevoelens (meerdere mogelijk)
  const [customOn, setCustomOn] = useState(false); // "iets anders" aangevinkt?
  const [custom, setCustom] = useState(''); // de vrije tekst bij "iets anders"
  const [mode, setMode] = useState<TimeMode>('now');
  // "vanaf" / "van": standaard het volgende hele uur
  const [fromMin, setFromMin] = useState(() => Math.min(roundUp(nowMin + 1, 60), LAST_MINUTE));
  // "tot" bij "Nu" en "Tussen": standaard 3 uur later, afgerond op een kwartier
  const [toMin, setToMin] = useState(() => Math.min(roundUp(nowMin + 180, 15), LAST_MINUTE));
  // Bij "Nu" is een eindtijd optioneel: standaard zonder (dan loopt het moment tot middernacht).
  const [nowUntil, setNowUntil] = useState(false);
  const [note, setNote] = useState(''); // optionele extra info bij het gevoel
  const [place, setPlace] = useState('');
  const [bubbleIds, setBubbleIds] = useState<string[]>([]); // aangevinkte bubbels
  const [excludedIds, setExcludedIds] = useState<string[]>([]); // uitgevinkte personen
  const [busy, setBusy] = useState(false);

  // Afgeleide waarden.
  // Alle gevoelens zoals ze gedeeld worden: de aangevinkte knoppen + eventueel de vrije tekst.
  const feelings = [...picked, ...(customOn && custom.trim() ? [custom.trim()] : [])];
  const label = feelings.length ? feelingText(feelings) : null; // bv. "drinks & eten"
  // Bij "Nu" zonder eindtijd geven we `null` mee: dan loopt het tot middernacht.
  const times = buildTimes(mode, fromMin, mode === 'now' && !nowUntil ? null : toMin);
  const timeOk = times.end > now && times.end > times.start; // tijdvak niet al voorbij
  // Iedereen die het moment echt krijgt: leden van de gekozen bubbels, min de uitgevinkten.
  const recipients = new Set(
    myBubbles
      .filter((b) => bubbleIds.includes(b.id))
      .flatMap((b) => b.memberIds)
      .filter((id) => !excludedIds.includes(id)),
  );
  const canShare = !!label && timeOk && recipients.size > 0;

  // Hoe het moment bij je vrienden zal verschijnen.
  const preview = label ? `${user?.username} heeft zin in ${label}. ${describeTime({ mode, ...times })}.` : null;

  /** Gevoel aan- of uitvinken (je mag er meerdere kiezen). */
  const toggleFeeling = (f: string) => setPicked((list) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]));

  /** Bubbel aan- of uitvinken. */
  const toggleBubble = (id: string) =>
    setBubbleIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  /**
   * Persoon aan- of uitvinken. Zit iemand in twee gekozen bubbels, dan geldt het
   * voor beide: uitgevinkt is uitgevinkt.
   */
  const togglePerson = (id: string) =>
    setExcludedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const share = async () => {
    if (!canShare || busy) return;
    setBusy(true);
    await shareMoment({
      feelings,
      mode,
      ...times,
      place: place.trim() || undefined,
      note: note.trim() || undefined, // leeg = geen extra info
      bubbleIds,
      // Alleen uitgevinkte mensen bewaren die echt in een gekozen bubbel zitten.
      excludedIds: excludedIds.filter((id) => myBubbles.some((b) => bubbleIds.includes(b.id) && b.memberIds.includes(id))),
    });
    // Formulier leegmaken voor de volgende keer en naar home gaan.
    setPicked([]);
    setCustomOn(false);
    setCustom('');
    setNote('');
    setPlace('');
    setMode('now');
    setNowUntil(false);
    setBubbleIds([]);
    setExcludedIds([]);
    setBusy(false);
    router.navigate('/');
  };

  return (
    <Page title="Deel een moment" subtitle="minder plannen, gewoon zeggen dat je vrij bent" variant="dusk">
      {/* 1. Waar heb je zin in? */}
      <SectionTitle>waar heb je zin in?</SectionTitle>
      <Text style={[st.help, { marginTop: -4, marginBottom: 10 }]}>kies er gerust meerdere</Text>
      <View style={st.wrap}>
        {FEELINGS.map((f) => (
          <Chip key={f.label} big label={`${f.emoji}  ${f.label}`} selected={picked.includes(f.label)} onPress={() => toggleFeeling(f.label)} />
        ))}
        <Chip big label="✏️  iets anders" selected={customOn} onPress={() => setCustomOn((on) => !on)} />
      </View>
      {customOn ? (
        <View style={{ marginTop: 14 }}>
          <Field label="Waar heb je zin in?" placeholder="bv. padel, terrasje…" value={custom} onChangeText={setCustom} maxLength={40} autoFocus />
        </View>
      ) : null}

      {/* Extra info: verschijnt zodra je iets kiest. De voorbeeldtekst past bij het eerste gekozen gevoel. */}
      {picked.length || customOn ? (
        <View style={{ marginTop: 18 }}>
          <Field
            label="Extra info (optioneel)"
            placeholder={noteHintFor(picked[0] ?? null)}
            value={note}
            onChangeText={setNote}
            maxLength={200}
            multiline // meerdere regels mag
            autoCapitalize="sentences"
            hint={note.length > 150 ? `nog ${200 - note.length} tekens` : undefined}
          />
        </View>
      ) : null}

      {/* 2. Wanneer? */}
      <View style={st.block}>
        <SectionTitle>wanneer?</SectionTitle>
        <View style={st.wrap}>
          <Chip label="Nu" selected={mode === 'now'} onPress={() => setMode('now')} />
          <Chip label="Vanaf…" selected={mode === 'from'} onPress={() => setMode('from')} />
          <Chip label="Tussen…" selected={mode === 'between'} onPress={() => setMode('between')} />
        </View>
        {/* Draaiwieltjes (uur : minuut), zoals een wekker op je gsm */}
        <View style={{ marginTop: 14, flexDirection: 'row', gap: 12 }}>
          {mode === 'now' ? (
            // "Nu": begint meteen. Een eindtijd is optioneel: eerst alleen een knopje om er een toe te voegen.
            nowUntil ? (
              <View style={{ flex: 1 }}>
                <TimeWheel label="nu meteen, tot" value={toMin} onChange={setToMin} />
                <Pressable onPress={() => setNowUntil(false)} hitSlop={8} accessibilityRole="button" style={{ marginTop: 8 }}>
                  <Text style={st.link}>✕ geen eindtijd</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={st.small}>nu meteen, zonder eindtijd</Text>
                <Pressable onPress={() => setNowUntil(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={st.link}>+ tot wanneer? (optioneel)</Text>
                </Pressable>
              </View>
            )
          ) : (
            <TimeWheel
              label={mode === 'from' ? 'vanaf' : 'van'}
              value={fromMin}
              onChange={(v) => {
                setFromMin(v);
                // Bij "tussen": zorg dat het einde na het begin blijft.
                if (mode === 'between' && toMin <= v) setToMin(Math.min(v + 60, LAST_MINUTE));
              }}
            />
          )}
          {mode === 'between' ? <TimeWheel label="tot" value={toMin} onChange={setToMin} /> : null}
        </View>
        {!timeOk ? <Text style={st.error}>Dat tijdvak is al voorbij.</Text> : null}
      </View>

      {/* 3. Waar? (optioneel, nooit live locatie) */}
      <View style={st.block}>
        <Field label="Waar? (optioneel)" placeholder="bv. in de buurt van het station" value={place} onChangeText={setPlace} maxLength={60} />
      </View>

      {/* 4. Met wie? */}
      <View style={st.block}>
        <SectionTitle>met wie?</SectionTitle>
        {myBubbles.length === 0 ? (
          // Zonder bubbels kun je nog niets delen: verwijs naar het bubbels-tabblad.
          <View style={st.note}>
            <Text style={st.noteText}>Je hebt nog geen bubbels. Maak er eerst een, bv. met je beste vrienden.</Text>
            <Button label="Maak een bubbel" kind="quiet" onPress={() => router.navigate('/bubbles')} />
          </View>
        ) : (
          <>
            <View style={st.wrap}>
              {myBubbles.map((b) => (
                <Chip key={b.id} label={`${b.name} (${b.memberIds.length})`} selected={bubbleIds.includes(b.id)} onPress={() => toggleBubble(b.id)} />
              ))}
            </View>

            {/* Per gekozen bubbel: wie zit erin? Iedereen staat aangevinkt; uitvinken = krijgt het niet. */}
            {myBubbles
              .filter((b) => bubbleIds.includes(b.id))
              .map((b) => (
                <View key={b.id} style={st.members}>
                  <Text style={st.membersTitle}>{b.name}</Text>
                  {b.memberIds.map((id) => (
                    <PersonCheck
                      key={id}
                      name={personById(id)?.username ?? 'onbekend'}
                      checked={!excludedIds.includes(id)}
                      onToggle={() => togglePerson(id)}
                      note="krijgt het niet"
                    />
                  ))}
                </View>
              ))}
            {bubbleIds.length > 0 ? (
              <Text style={st.help}>
                {recipients.size === 1 ? '1 persoon krijgt dit moment' : `${recipients.size} personen krijgen dit moment`}
              </Text>
            ) : null}
          </>
        )}
      </View>

      {/* Voorbeeld van hoe je vrienden het zien */}
      {preview ? (
        <View style={st.preview}>
          <Text style={st.previewLabel}>je vrienden zien:</Text>
          <Text style={st.previewText}>{preview}</Text>
          {/* De extra info, tussen aanhalingstekens zoals op het kaartje bij je vrienden */}
          {note.trim() ? <Text style={st.previewNote}>“{note.trim()}”</Text> : null}
        </View>
      ) : null}

      {myMoments.length ? (
        <Text style={st.help}>
          Je deelt al {myMoments.length === 1 ? '1 moment' : `${myMoments.length} momenten`}; dit komt erbij.
        </Text>
      ) : null}

      <Button label="Deel moment" onPress={share} disabled={!canShare} loading={busy} style={{ marginTop: 18 }} />
    </Page>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, // knopjes naast elkaar, doorlopend op de volgende regel
  block: { marginTop: 28 },
  small: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft },
  link: { fontFamily: fonts.hand, fontSize: 21, color: colors.clay }, // handgeschreven link, bv. "+ tot wanneer?"
  help: { fontFamily: fonts.hand, fontSize: 19, color: colors.inkSoft, marginTop: 10 },
  error: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.error, marginTop: 8 },
  note: { backgroundColor: colors.paperDeep, borderRadius: 6, padding: 16, gap: 12 },
  // Ledenlijst van een gekozen bubbel
  members: {
    marginTop: 14,
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderLeftWidth: 3,
    borderLeftColor: colors.sage,
  },
  membersTitle: { fontFamily: fonts.hand, fontSize: 22, color: colors.moss },
  noteText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  // Voorbeeldkaartje, zoals een briefje.
  preview: {
    marginTop: 28,
    backgroundColor: '#FFFCF5',
    borderRadius: 4,
    padding: 16,
    borderLeftWidth: 3,
    borderLeftColor: colors.sun,
    transform: [{ rotate: '-0.6deg' }],
  },
  previewLabel: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkSoft },
  previewText: { fontFamily: fonts.hand, fontSize: 23, lineHeight: 26, color: colors.ink, marginTop: 4 },
  previewNote: { fontFamily: fonts.serifItalic, fontSize: 16, lineHeight: 22, color: colors.inkSoft, marginTop: 6 },
});
