/**
 * ui.tsx – herbruikbare bouwstenen voor de schermen:
 * - Button      een knop (terracotta of "stil" met enkel een rand)
 * - Field       een invoerveld dat eruitziet als schrijven op papier
 * - AuthScreen  de lay-out van login en account aanmaken
 * - FormError   een foutmelding voor het hele formulier
 * - SwitchLink  "Nog geen account? Kom erbij" onderaan
 * - Chip        een keuzeknopje (gevoel, uur, bubbel)
 * - SectionTitle een kleine kop in handschrift boven een deel van een formulier
 * - t           een paar gedeelde tekststijlen
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../lib/theme';
import { Note, Scene } from './Scene';

/**
 * Een knop.
 * - `kind='primary'` (standaard): gevuld terracotta, voor de hoofdactie.
 * - `kind='quiet'`: doorzichtig met een rand, voor minder belangrijke acties (Annuleer, Log uit).
 * - `disabled`: knop is half doorzichtig en doet niets.
 * - `loading`: toont een draaiend icoontje in plaats van de tekst, en doet niets.
 */
export function Button({
  label,
  onPress,
  disabled,
  loading,
  kind = 'primary',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  kind?: 'primary' | 'quiet';
  style?: StyleProp<ViewStyle>;
}) {
  const inactive = disabled || loading; // in beide gevallen negeren we tikken
  const quiet = kind === 'quiet';
  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      // `pressed` is true zolang je de knop ingedrukt houdt: dan wordt hij iets donkerder en kleiner.
      style={({ pressed }) => [
        st.btn,
        quiet ? st.btnQuiet : { backgroundColor: pressed ? colors.clayDeep : colors.clay },
        { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed && !inactive ? 0.98 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={quiet ? colors.ink : colors.paper} />
      ) : (
        <Text style={[st.btnText, quiet && { color: colors.ink }]}>{label}</Text>
      )}
    </Pressable>
  );
}

/**
 * Een invoerveld, gestyled als schrijven op papier: een label, één lijn om op te
 * schrijven, en daaronder een tip in handschrift of een foutmelding.
 *
 * - `label`: tekst boven het veld (wordt ook voorgelezen door schermlezers).
 * - `error`: foutmelding; als die er is, wordt de lijn rood en vervangt ze de tip.
 * - `hint`: korte uitleg onder het veld.
 * - `secure`: voor wachtwoorden; verbergt de tekst en toont een "toon/verberg"-knop.
 * - Alle andere props (value, onChangeText, placeholder, ...) gaan rechtstreeks naar de TextInput.
 */
export function Field({
  label,
  error,
  hint,
  secure,
  ...input
}: TextInputProps & { label: string; error?: string | null; hint?: string; secure?: boolean }) {
  const [focus, setFocus] = useState(false); // staat de cursor in dit veld?
  const [show, setShow] = useState(false); // wachtwoord zichtbaar gemaakt?
  return (
    <View>
      {/* Label wordt terracotta als het veld actief is */}
      <Text style={[st.label, focus && { color: colors.clay }]}>{label}</Text>

      {/* De "schrijflijn": dikker en terracotta bij focus, rood bij een fout */}
      <View
        style={[
          st.line,
          focus && { borderBottomColor: colors.clay, borderBottomWidth: 2 },
          !!error && { borderBottomColor: colors.error },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.faint}
          autoCapitalize="none" // geen automatische hoofdletter (gebruikersnamen zijn klein)
          autoCorrect={false} // geen autocorrectie op namen en wachtwoorden
          secureTextEntry={secure && !show}
          {...input}
          accessibilityLabel={label}
          // We houden zelf focus bij voor de stijl, maar roepen ook de eigen handlers
          // van het scherm aan (bv. onBlur om een fout te tonen na het verlaten).
          onFocus={(e) => {
            setFocus(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            input.onBlur?.(e);
          }}
          style={st.input}
        />
        {/* Toon/verberg-knop, alleen bij wachtwoordvelden */}
        {secure ? (
          <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} accessibilityRole="button" style={{ paddingLeft: 10 }}>
            <Text style={st.toggle}>{show ? 'verberg' : 'toon'}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Een fout gaat altijd voor op de tip */}
      {error ? (
        <Text style={st.error}>{error}</Text>
      ) : hint ? (
        <Text style={st.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/**
 * Lay-out voor login en account aanmaken:
 * bovenaan het landschap met het "moments"-briefje en de slogan,
 * daaronder een vel briefpapier met de titel, uitleg en het formulier (`children`).
 *
 * - `variant`: tijdstip van het landschap ('afternoon' of 'dusk').
 * - `title` / `subtitle`: kop en uitleg bovenaan het vel papier.
 */
export function AuthScreen({
  variant,
  title,
  subtitle,
  children,
}: {
  variant: 'afternoon' | 'dusk';
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  // Ruimte voor de notch/statusbalk bovenaan en de navigatiebalk onderaan.
  const insets = useSafeAreaInsets();
  return (
    // Schuift de inhoud omhoog als het toetsenbord opent (nodig op iOS; Android doet het zelf).
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.paper }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 36 }}
        keyboardShouldPersistTaps="handled" // tikken op knoppen werkt ook als het toetsenbord open is
      >
        <Scene variant={variant} height={300 + insets.top}>
          <View style={{ paddingTop: insets.top + 34, paddingHorizontal: 26, alignItems: 'flex-start' }}>
            {/* De titel van de app, opgeplakt als een briefje */}
            <Note text="moments" rotate={-4} style={{ position: 'relative' }} textStyle={st.logo} />
            <Text style={st.tagline}>stop overplanning,{'\n'}enjoy the moment</Text>
          </View>
        </Scene>

        {/* Het vel papier, dat een beetje over het landschap schuift (negatieve marge) */}
        <View style={st.sheet}>
          <Text style={st.title}>{title}</Text>
          <Text style={st.subtitle}>{subtitle}</Text>
          <View style={{ gap: 26, marginTop: 30 }}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Foutmelding voor het hele formulier (bv. "Gebruikersnaam of wachtwoord klopt niet."). Toont niets als er geen fout is. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={st.formError}>
      <Text style={[st.error, { marginTop: 0 }]}>{message}</Text>
    </View>
  );
}

/**
 * Regel onderaan om te wisselen tussen login en account aanmaken,
 * bv. "Nog geen account?" met daaronder de link (`children`) in handschrift.
 */
export function SwitchLink({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', marginTop: 4 }}>
      <Text style={st.switchQ}>{question}</Text>
      {children}
    </View>
  );
}

/**
 * Een keuzeknopje (bv. een gevoel, een uur of een bubbel).
 * Niet gekozen: papier met een rand. Gekozen: gevuld terracotta, iets scheef, als een stickertje.
 */
export function Chip({
  label,
  selected,
  onPress,
  big,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  big?: boolean; // grotere variant, voor de gevoelens
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        st.chip,
        big && st.chipBig,
        selected && st.chipOn,
        { opacity: pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={[st.chipText, big && { fontSize: 17 }, selected && { color: colors.paper }]}>{label}</Text>
    </Pressable>
  );
}

/** Kleine kop boven een deel van een formulier, in handschrift (bv. "Wanneer?"). */
export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={st.section}>{children}</Text>;
}

/** Gedeelde tekststijlen die schermen ook zelf gebruiken. */
export const t = StyleSheet.create({
  body: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, lineHeight: 23 }, // gewone tekst
  hand: { fontFamily: fonts.hand, fontSize: 26, color: colors.clay }, // handgeschreven accent
  link: { fontFamily: fonts.handBold, fontSize: 28, color: colors.clay, textDecorationLine: 'underline' }, // link
});

/** Stijlen die alleen in dit bestand gebruikt worden. */
const st = StyleSheet.create({
  logo: { fontFamily: fonts.serifBoldItalic, fontSize: 40, lineHeight: 44, color: colors.ink, letterSpacing: -1, paddingHorizontal: 4 },
  tagline: { fontFamily: fonts.hand, fontSize: 24, lineHeight: 24, color: colors.inkSoft, marginTop: 18 },
  // Het vel briefpapier met het formulier, met een zachte schaduw.
  sheet: {
    marginTop: -26,
    marginHorizontal: 14,
    backgroundColor: '#FFFBF3',
    borderRadius: 6,
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 30,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  title: { fontFamily: fonts.serif, fontSize: 38, lineHeight: 42, color: colors.ink, letterSpacing: -1 },
  subtitle: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.inkSoft, marginTop: 8 },
  // Invoerveld
  label: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft, letterSpacing: 0.4 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: colors.ink,
    paddingBottom: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.serif,
    fontSize: 21,
    color: colors.ink,
    paddingVertical: 8,
    // Op web tekent de browser standaard een blauwe rand rond een actief veld; die halen we weg
    // omdat de lijn zelf al van kleur verandert.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  toggle: { fontFamily: fonts.hand, fontSize: 22, color: colors.clay },
  hint: { fontFamily: fonts.hand, fontSize: 19, lineHeight: 21, color: colors.inkSoft, marginTop: 6 },
  error: { fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 19, color: colors.error, marginTop: 7 },
  formError: {
    backgroundColor: '#FBE4DA',
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  // Knop
  btn: {
    borderRadius: 999, // volledig ronde uiteinden
    paddingVertical: 16,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56, // groot genoeg om makkelijk aan te tikken
  },
  btnQuiet: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.ink },
  btnText: { fontFamily: fonts.serifBoldItalic, fontSize: 20, color: colors.paper, letterSpacing: -0.2 },
  switchQ: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  // Keuzeknopje
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: '#FFFBF3',
  },
  chipBig: { paddingHorizontal: 16, paddingVertical: 11 },
  chipOn: { backgroundColor: colors.clay, borderColor: colors.clay, transform: [{ rotate: '-2deg' }] },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  section: { fontFamily: fonts.hand, fontSize: 26, color: colors.clay, marginBottom: 10 },
});
