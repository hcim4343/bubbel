/**
 * NotificationSettings.tsx – kaartje "meldingen" op het tabblad "ik".
 *
 * - Meldingen aanzetten (vraagt toestemming aan gsm/browser) of uitzetten.
 * - Rustige uren: tussen twee tijden geen meldingen (standaard 23:00–08:00).
 * - Standaardgeluid en -kleur, voor vrienden die in geen enkele bubbel van je zitten.
 *   Per bubbel kies je dat op het bubbels-tabblad.
 * - Een testmelding sturen.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNotifications } from '../lib/notifications';
import { colors, fonts } from '../lib/theme';
import { NotifyStylePicker } from './NotifyStylePicker';
import { TimeWheel } from './TimeWheel';
import { Button } from './ui';

export function NotificationSettings() {
  const { settings, permission, enable, disable, setQuiet, setDefaultStyle, sendTest } = useNotifications();
  const on = settings.enabled && permission === 'granted';

  return (
    <View style={st.card}>
      <Text style={st.label}>meldingen</Text>

      {/* Status en aan/uit */}
      {permission === 'unsupported' ? (
        <Text style={st.body}>Deze browser kan geen meldingen tonen.</Text>
      ) : permission === 'denied' ? (
        <Text style={st.body}>
          Meldingen zijn geblokkeerd. Zet ze aan in de instellingen van je {'\n'}gsm of browser, en kom dan terug.
        </Text>
      ) : on ? (
        <>
          <Text style={st.body}>Je krijgt één melding per nieuw moment voor jou. Geen herinneringen.</Text>
          <Button label="Meldingen uitzetten" kind="quiet" onPress={disable} />
        </>
      ) : (
        <>
          <Text style={st.body}>Krijg een melding als een vriend iets met je deelt.</Text>
          <Button label="Meldingen aanzetten" onPress={enable} />
        </>
      )}

      {/* De rest pas tonen als meldingen aan staan */}
      {on ? (
        <>
          {/* Rustige uren */}
          <View style={st.section}>
            <Pressable
              onPress={() => setQuiet({ quietOn: !settings.quietOn })}
              accessibilityRole="switch"
              accessibilityState={{ checked: settings.quietOn }}
            >
              <Text style={st.toggle}>{settings.quietOn ? '☾ rustige uren: aan' : '☾ rustige uren: uit'}</Text>
            </Pressable>
            {settings.quietOn ? (
              <>
                <Text style={st.small}>tussen deze uren komt er geen melding</Text>
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                  <TimeWheel label="van" value={settings.quietFrom} onChange={(v) => setQuiet({ quietFrom: v })} />
                  <TimeWheel label="tot" value={settings.quietTo} onChange={(v) => setQuiet({ quietTo: v })} />
                </View>
              </>
            ) : null}
          </View>

          {/* Standaardgeluid en -kleur */}
          <View style={st.section}>
            <Text style={st.sub}>standaard</Text>
            <Text style={st.small}>voor vrienden die in geen enkele bubbel van je zitten. per bubbel kies je dit bij &quot;bubbels&quot;.</Text>
            <View style={{ marginTop: 10 }}>
              <NotifyStylePicker value={settings.defaultStyle} onChange={setDefaultStyle} />
            </View>
          </View>

          <Button label="Stuur een testmelding" kind="quiet" onPress={() => sendTest(settings.defaultStyle)} />
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    padding: 20,
    gap: 12,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  label: { fontFamily: fonts.hand, fontSize: 24, color: colors.clay },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  section: { borderTopWidth: 1, borderTopColor: colors.paperDeep, paddingTop: 12 },
  sub: { fontFamily: fonts.serifBold, fontSize: 17, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft, marginTop: 2 },
  toggle: { fontFamily: fonts.hand, fontSize: 22, color: colors.ink },
});
