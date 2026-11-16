/**
 * theme.ts – de kleuren en lettertypes van de app, op één plek.
 *
 * De stijl: een late namiddag buiten. Warm papier, een lage zon boven de heuvels,
 * handschrift zoals een briefje van een vriend. De app moet aanvoelen als een
 * uitnodiging om naar buiten te gaan, niet als nog een feed.
 *
 * Wil je een kleur of lettertype aanpassen? Doe het hier, dan verandert het overal.
 */
import { Caveat_500Medium, Caveat_700Bold } from '@expo-google-fonts/caveat';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  Fraunces_600SemiBold_Italic,
} from '@expo-google-fonts/fraunces';

/** Alle kleuren van de app. */
export const colors = {
  paper: '#FBF4E8', // crèmekleurig briefpapier: de achtergrond
  paperDeep: '#F3E6CF', // zand: iets donkerder papier, voor scheidingslijnen en de rand op web
  ink: '#22382B', // diep bosgroen: gebruiken we als "zwart" voor tekst
  inkSoft: '#5E6B5F', // zachter groen-grijs: voor labels en uitleg
  faint: '#A79C88', // vaag: voor placeholders in invoervelden
  clay: '#D4643A', // terracotta: knoppen, links, accenten
  clayDeep: '#B24F2A', // donkerder terracotta: knop terwijl je erop drukt
  sun: '#F4B740', // zonnegeel: de zon en het plakband
  peach: '#F6C9A6', // perzik: lucht
  blush: '#EFA587', // roze-oranje: lucht bij schemering
  sage: '#9DB38A', // saliegroen: achterste heuvel
  moss: '#56785A', // mosgroen: middelste heuvel, "opgeslagen ✓"
  error: '#B23A2A', // rood-bruin: foutmeldingen
};

/**
 * Namen van de lettertypes, om te gebruiken als `fontFamily` in stijlen.
 * - serif (Fraunces): titels, knoppen en wat je typt; warm en klassiek.
 * - hand (Caveat): handschrift voor briefjes, tips en links.
 * - sans (DM Sans): kleine labels en lopende tekst, goed leesbaar.
 */
export const fonts = {
  serif: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  serifBold: 'Fraunces_600SemiBold',
  serifBoldItalic: 'Fraunces_600SemiBold_Italic',
  hand: 'Caveat_500Medium',
  handBold: 'Caveat_700Bold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
};

/**
 * De lettertypebestanden zelf. Worden één keer geladen bij het opstarten
 * (zie useFonts in src/app/_layout.tsx). De namen hier moeten overeenkomen
 * met de waarden in `fonts` hierboven.
 */
export const fontFiles = {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  Fraunces_600SemiBold_Italic,
  Caveat_500Medium,
  Caveat_700Bold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
};
