/**
 * Scene.tsx – het getekende landschap bovenaan de schermen, en het "briefje met plakband".
 *
 * Alles is getekend met gewone Views (rondjes en afgeronde vlakken), zonder
 * afbeeldingen of SVG. Zo ziet het er op web en Android precies hetzelfde uit.
 */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../lib/theme';

/**
 * Een lage zon boven glooiende heuvels, met twee vogeltjes.
 *
 * - `variant`: 'afternoon' (namiddag, login en home) of 'dusk' (schemering, account aanmaken):
 *   bij schemering is de lucht rozer en staat de zon lager.
 * - `height`: hoogte van de scène in pixels.
 * - `children`: wat er bovenop het landschap staat (bv. het briefje met "moments").
 *
 * De voorste heuvel heeft dezelfde kleur als het papier, zodat het landschap
 * naadloos overloopt in de rest van de pagina.
 */
export function Scene({
  variant = 'afternoon',
  height = 330,
  children,
}: {
  variant?: 'afternoon' | 'dusk';
  height?: number;
  children?: React.ReactNode;
}) {
  const dusk = variant === 'dusk';
  // Kleurverloop van de lucht, van boven naar onder.
  const sky: [string, string, string] = dusk ? ['#F2B9A2', '#F6C9A6', '#FBE3C4'] : ['#FBE6C8', '#F9D9B4', '#F6C9A6'];
  return (
    // overflow: 'hidden' knipt de heuvels af die buiten de scène uitsteken.
    <View style={{ height, overflow: 'hidden' }}>
      {/* De lucht */}
      <LinearGradient colors={sky} style={StyleSheet.absoluteFill} />

      {/* De zon: een zachte gloed (halo) met daarin de zon zelf. Posities zijn relatief t.o.v. de hoogte. */}
      <View style={[st.halo, { top: dusk ? height * 0.42 : height * 0.3, right: dusk ? 40 : 24 }]} />
      <View style={[st.sun, { top: dusk ? height * 0.42 + 30 : height * 0.3 + 30, right: dusk ? 70 : 54 }]} />

      {/* Twee vogeltjes rechtsboven in de lucht (ver van de titel, zodat ze niet overlappen) */}
      <Bird x={dusk ? 240 : 250} y={height * 0.16} size={14} />
      <Bird x={dusk ? 268 : 278} y={height * 0.11} size={10} />

      {/* De heuvels, van achter naar voor: salie, mos, en tot slot papierkleur */}
      <View style={[st.hill, { backgroundColor: colors.sage, top: height * 0.62, left: -220, width: 620 }]} />
      <View style={[st.hill, { backgroundColor: colors.moss, top: height * 0.7, left: 120, width: 560 }]} />
      <View style={[st.hill, { backgroundColor: colors.paper, top: height * 0.84, left: -120, width: 900, height: 300 }]} />

      {/* Inhoud bovenop het landschap */}
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </View>
  );
}

/**
 * Eén vogeltje: twee dunne streepjes (vleugels) die schuin tegen elkaar staan.
 * `x`/`y` = positie in pixels, `size` = lengte van een vleugel.
 */
function Bird({ x, y, size }: { x: number; y: number; size: number }) {
  const wing = { width: size, height: 2, backgroundColor: colors.ink, borderRadius: 1, opacity: 0.7 };
  return (
    <View style={{ position: 'absolute', left: x, top: y, flexDirection: 'row' }}>
      <View style={[wing, { transform: [{ rotate: '22deg' }], marginRight: -2 }]} />
      <View style={[wing, { transform: [{ rotate: '-22deg' }] }]} />
    </View>
  );
}

/**
 * Een briefje met een stukje plakband erop, zoals een berichtje van een vriend.
 * Wordt gebruikt voor de titel "moments" bovenaan elk scherm.
 *
 * - `text`: wat er op het briefje staat.
 * - `rotate`: hoe scheef het hangt, in graden.
 * - `style`: extra stijl voor het briefje (bv. positie).
 * - `textStyle`: extra stijl voor de tekst (standaard handschrift).
 */
export function Note({
  text,
  rotate = 4,
  style,
  textStyle,
}: {
  text: string;
  rotate?: number;
  style?: object;
  textStyle?: object;
}) {
  return (
    <View style={[st.note, { transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <View style={st.tape} />
      <Text style={[st.noteText, textStyle]}>{text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  // Zachte, doorschijnende gloed rond de zon.
  halo: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.sun,
    opacity: 0.22,
  },
  // De zon zelf: een geel rondje.
  sun: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: colors.sun,
  },
  // Een heuvel: een breed vlak met een heel ronde bovenkant.
  hill: {
    position: 'absolute',
    height: 400,
    borderTopLeftRadius: 9999,
    borderTopRightRadius: 9999,
  },
  // Het papiertje van het briefje, met een zachte schaduw (iOS/web: shadow*, Android: elevation).
  note: {
    position: 'absolute',
    backgroundColor: '#FFFCF5',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    borderRadius: 3,
    shadowColor: '#5A3A1A',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  // Het stukje geel plakband bovenaan het briefje.
  tape: {
    position: 'absolute',
    top: -9,
    alignSelf: 'center',
    left: '30%',
    width: 46,
    height: 16,
    backgroundColor: 'rgba(244, 183, 64, 0.55)',
    transform: [{ rotate: '-4deg' }],
  },
  // Standaardtekst op een briefje: handschrift.
  noteText: { fontFamily: fonts.hand, fontSize: 24, color: colors.ink, lineHeight: 26 },
});
