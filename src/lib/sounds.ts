/**
 * sounds.ts – de geluiden en kleuren waaruit je kiest voor meldingen.
 *
 * De geluidsbestanden staan in assets/sounds/ en worden via app.json (plugin
 * "expo-notifications") mee in de Android/iOS-app gebouwd. Op web spelen we ze
 * zelf af, want browsers laten geen eigen meldingsgeluid toe.
 */

/** Een meldingsgeluid. `file` is de bestandsnaam zoals Android/iOS hem kent (null = standaardgeluid). */
export interface Sound {
  id: SoundId;
  label: string;
  file: string | null;
}

export type SoundId = 'standaard' | 'pling' | 'belletje' | 'vogeltje' | 'zacht';

export const SOUNDS: Sound[] = [
  { id: 'standaard', label: 'standaard', file: null },
  { id: 'pling', label: 'pling', file: 'pling.wav' },
  { id: 'belletje', label: 'belletje', file: 'belletje.wav' },
  { id: 'vogeltje', label: 'vogeltje', file: 'vogeltje.wav' },
  { id: 'zacht', label: 'zacht', file: 'zacht.wav' },
];

export const soundById = (id: SoundId): Sound => SOUNDS.find((s) => s.id === id) ?? SOUNDS[0];

/** De geluidsbestanden zelf, om af te spelen (op web en als voorbeeld). */
export const SOUND_ASSETS: Partial<Record<SoundId, number>> = {
  pling: require('../../assets/sounds/pling.wav'),
  belletje: require('../../assets/sounds/belletje.wav'),
  vogeltje: require('../../assets/sounds/vogeltje.wav'),
  zacht: require('../../assets/sounds/zacht.wav'),
};

/**
 * Kleuren voor meldingen. Op Android kleurt dit het icoontje en de accenten van de
 * melding; op web en iPhone kan dat niet, daar zie je de kleur alleen in de app.
 */
export const NOTIFY_COLORS = [
  { id: 'terracotta', hex: '#D4643A' },
  { id: 'zon', hex: '#E0A21C' },
  { id: 'mos', hex: '#56785A' },
  { id: 'lila', hex: '#8E7CC3' },
  { id: 'lucht', hex: '#4A90C2' },
  { id: 'roos', hex: '#D9577A' },
];
