/**
 * (tabs)/bubbles.tsx – vrienden uitnodigen en je bubbels beheren (route "/bubbles").
 *
 * Bovenaan: je eigen invite link. Stuur die naar iemand (WhatsApp, sms, ...); wie hem
 * opent en accepteert, wordt je vriend. Mensen toevoegen op naam of nummer kan bewust niet.
 * Daaronder: je vrienden.
 * Onderaan: je bubbels. Een bubbel is een groepje vrienden met een naam, bv. "Close friends".
 * Wat je met de ene bubbel deelt, ziet de andere niet.
 */
import Feather from '@expo/vector-icons/Feather';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Page } from '../../components/Page';
import { PersonCheck } from '../../components/PersonCheck';
import { Button, Field, FormError, SectionTitle } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { Bubble, useData } from '../../lib/data';
import { colors, fonts } from '../../lib/theme';

/** Kaartje met je invite link en knoppen om hem te delen of te kopiëren. */
function InviteCard() {
  const { user, inviteCode } = useAuth();
  const [copied, setCopied] = useState(false);
  if (!inviteCode) return null;

  // Volledige link naar het invite-scherm. Op web wordt dit bv. https://<site>/bubbel/invite/<code>,
  // in de app een link die Moments zelf opent.
  // createURL houdt op web geen rekening met de base URL (de submap op GitHub Pages),
  // dus die zetten we er zelf voor. EXPO_BASE_URL wordt bij het bouwen ingevuld (bv. "/bubbel").
  const base = Platform.OS === 'web' ? (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '') : '';
  const link = Linking.createURL(`${base}/invite/${inviteCode}`);
  const message = `Hey! Ik zit op Moments, zo zie je wanneer ik vrij ben. Doe mee: ${link}`;

  const copy = async () => {
    await Clipboard.setStringAsync(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // "gekopieerd" na 2 seconden terug weg
  };

  const share = async () => {
    try {
      // Opent het deelmenu van de telefoon (WhatsApp, sms, ...).
      await Share.share({ message });
    } catch {
      // Sommige browsers hebben geen deelmenu: dan kopiëren we de link gewoon.
      await copy();
    }
  };

  return (
    <View style={st.invite}>
      <Text style={st.inviteTitle}>Nodig je vrienden uit</Text>
      <Text style={st.inviteText}>
        Stuur je persoonlijke link. Wie hem opent en accepteert, wordt je vriend, {user?.username}.
      </Text>
      {/* De link zelf, selecteerbaar */}
      <Text selectable style={st.link} numberOfLines={2}>
        {link}
      </Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Deel link" onPress={share} style={{ flex: 1 }} />
        <Button label={copied ? 'Gekopieerd ✓' : 'Kopieer'} kind="quiet" onPress={copy} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/**
 * Formulier om een bubbel te maken of aan te passen.
 * Je kiest de leden uit je vrienden door ze aan te vinken.
 * - `bubble`: de bubbel om aan te passen, of `null` voor een nieuwe.
 * - `onDone`: wordt aangeroepen als het formulier sluit.
 */
function BubbleEditor({ bubble, onDone }: { bubble: Bubble | null; onDone: () => void }) {
  const { friends, saveBubble, deleteBubble } = useData();
  const [name, setName] = useState(bubble?.name ?? '');
  const [memberIds, setMemberIds] = useState<string[]>(bubble?.memberIds ?? []);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false); // eerste tik op Verwijder vraagt bevestiging

  /** Vriend aan- of uitvinken. */
  const toggle = (id: string) => {
    setMemberIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setFormError(null);
  };

  const save = async () => {
    if (!name.trim()) return setFormError('Geef je bubbel een naam.');
    if (memberIds.length === 0) return setFormError('Vink minstens één vriend aan.');
    await saveBubble({ id: bubble?.id, name, memberIds });
    onDone();
  };

  return (
    <View style={st.card}>
      <Text style={st.cardLabel}>{bubble ? 'bubbel aanpassen' : 'nieuwe bubbel'}</Text>
      <View style={{ gap: 20, marginTop: 12 }}>
        <Field
          label="Naam"
          placeholder="bv. Close friends"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setFormError(null);
          }}
          maxLength={30}
          autoCapitalize="sentences" // namen van bubbels mogen wel met een hoofdletter
        />

        {/* Je vrienden, aan te vinken */}
        <View>
          <Text style={st.small}>Wie zit erin?</Text>
          {friends.length === 0 ? (
            <Text style={st.help}>Je hebt nog geen vrienden. Stuur eerst je invite link.</Text>
          ) : (
            friends.map((f) => (
              <PersonCheck key={f.id} name={f.username} checked={memberIds.includes(f.id)} onToggle={() => toggle(f.id)} />
            ))
          )}
        </View>

        <FormError message={formError} />
        <Button label={bubble ? 'Opslaan' : 'Maak bubbel'} onPress={save} disabled={friends.length === 0} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Annuleer" kind="quiet" onPress={onDone} style={{ flex: 1 }} />
          {bubble ? (
            <Button
              label={confirmDelete ? 'Zeker?' : 'Verwijder'}
              kind="quiet"
              style={{ flex: 1 }}
              onPress={async () => {
                if (!confirmDelete) return setConfirmDelete(true);
                await deleteBubble(bubble.id);
                onDone();
              }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

export default function BubblesScreen() {
  const { friends, myBubbles, personById, removeFriend, reload } = useData();
  // Welke bubbel wordt bewerkt: `null` = geen, 'new' = nieuwe bubbel, anders de id.
  const [editing, setEditing] = useState<string | null>(null);
  // Vriend waarvoor we bevestiging vragen om te verwijderen.
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  return (
    <Page title="Vrienden & bubbels" subtitle="wat je in de ene bubbel deelt, ziet de andere niet" onRefresh={reload}>
      <InviteCard />

      {/* Je vrienden */}
      <View style={st.section}>
        <SectionTitle>{`je vrienden (${friends.length})`}</SectionTitle>
        {friends.length === 0 ? (
          <Text style={st.help}>Nog niemand. Zodra iemand je link accepteert, verschijnt die hier.</Text>
        ) : (
          friends.map((f) => (
            <View key={f.id} style={st.friend}>
              <View style={st.avatar}>
                <Text style={st.initial}>{f.username.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={st.friendName}>{f.username}</Text>
              {/* Twee keer tikken om iemand als vriend te verwijderen */}
              <Pressable
                onPress={async () => {
                  if (confirmRemove !== f.id) return setConfirmRemove(f.id);
                  await removeFriend(f.id);
                  setConfirmRemove(null);
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={st.remove}>{confirmRemove === f.id ? 'zeker?' : 'verwijder'}</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Je bubbels */}
      <View style={st.section}>
        <SectionTitle>je bubbels</SectionTitle>
        {editing === 'new' ? <BubbleEditor bubble={null} onDone={() => setEditing(null)} /> : null}

        {myBubbles.length === 0 && editing !== 'new' ? (
          <Text style={st.help}>Nog geen bubbels. Begin met een klein groepje, bv. de mensen die je het snelst zou bellen.</Text>
        ) : null}

        {/* De bubbel die je bewerkt, wordt vervangen door het formulier */}
        {myBubbles.map((b) =>
          editing === b.id ? (
            <BubbleEditor key={b.id} bubble={b} onDone={() => setEditing(null)} />
          ) : (
            <Pressable key={b.id} onPress={() => setEditing(b.id)} style={st.bubble} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={st.bubbleName}>{b.name}</Text>
                <Text style={st.bubbleMembers} numberOfLines={2}>
                  {b.memberIds.map((id) => personById(id)?.username).filter(Boolean).join(', ') || 'nog niemand'}
                </Text>
              </View>
              <View style={st.count}>
                <Text style={st.countText}>{b.memberIds.length}</Text>
              </View>
              <Feather name="edit-2" size={16} color={colors.inkSoft} />
            </Pressable>
          ),
        )}

        {editing === null ? <Button label="+ Maak een bubbel" kind="quiet" onPress={() => setEditing('new')} style={{ marginTop: 6 }} /> : null}
      </View>
    </Page>
  );
}

const st = StyleSheet.create({
  section: { marginTop: 30 },
  small: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft, marginBottom: 4 },
  help: { fontFamily: fonts.hand, fontSize: 20, lineHeight: 23, color: colors.inkSoft, marginBottom: 10 },
  // Invite-kaartje, als een briefje met een gele streep.
  invite: {
    backgroundColor: '#FFFCF5',
    borderRadius: 6,
    padding: 18,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.sun,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  inviteTitle: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink, letterSpacing: -0.5 },
  inviteText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  link: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.ink,
    backgroundColor: colors.paperDeep,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  // Vriend in de lijst
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.sun, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  friendName: { flex: 1, fontFamily: fonts.serif, fontSize: 18, color: colors.ink },
  remove: { fontFamily: fonts.hand, fontSize: 19, color: colors.error },
  // Kaart rond het bubbel-formulier
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 20,
    marginBottom: 18,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  cardLabel: { fontFamily: fonts.hand, fontSize: 24, color: colors.clay },
  // Eén bubbel in de lijst: een rond "zeepbel"-kaartje.
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFBF3',
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: colors.sage,
  },
  bubbleName: { fontFamily: fonts.serif, fontSize: 21, color: colors.ink },
  bubbleMembers: { fontFamily: fonts.hand, fontSize: 19, color: colors.inkSoft, marginTop: 2 },
  count: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.sun,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink },
});
