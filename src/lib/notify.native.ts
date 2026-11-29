/**
 * notify.native.ts – meldingen tonen, versie voor ANDROID en iOS.
 *
 * Zelfde functies als notify.ts (web); Expo kiest automatisch het juiste bestand.
 *
 * Werking op Android:
 * - Elk geluid krijgt een eigen "kanaal" (channel), want het geluid van een kanaal kan
 *   na het aanmaken niet meer veranderen (beperking van Android). Het kanaal heet bv.
 *   "Moments · belletje" en is ook terug te vinden in de meldingsinstellingen van de gsm.
 * - De kleur zetten we per melding (content.color): die kleurt het icoontje/accent.
 *
 * Let op: eigen geluiden werken pas in een echte build (EAS), niet in Expo Go;
 * daar hoor je het standaardgeluid. Meldingen zelf werken wel in Expo Go.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { SOUNDS, SoundId, soundById } from './sounds';

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotifyInput {
  title: string;
  body: string;
  sound: SoundId;
  color: string;
  tag?: string;
}

// Hoe een melding getoond wordt terwijl de app open staat: wel tonen, met geluid.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Naam van het Android-kanaal voor een geluid. */
const channelId = (sound: SoundId) => `moments-${sound}`;

/** Maakt (eenmalig) de Android-kanalen aan, één per geluid. */
let channelsReady: Promise<void> | null = null;
function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelsReady ??= (async () => {
    for (const s of SOUNDS) {
      await Notifications.setNotificationChannelAsync(channelId(s.id), {
        name: `Moments · ${s.label}`,
        importance: AndroidImportance.HIGH,
        sound: s.file ?? 'default',
        vibrationPattern: [0, 200, 120, 200],
      });
    }
  })();
  return channelsReady;
}

/** Zet de toestemming van expo-notifications om naar onze eenvoudige vorm. */
function toPermission(p: Notifications.NotificationPermissionsStatus): Permission {
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'default' : 'denied';
}

export async function getPermission(): Promise<Permission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestPermission(): Promise<Permission> {
  await ensureChannels(); // op Android moet er een kanaal zijn voor de vraag verschijnt
  return toPermission(await Notifications.requestPermissionsAsync());
}

/** Speelt een geluid als voorbeeld: op de gsm doen we dat met een testmelding. */
export async function playSound(sound: SoundId): Promise<void> {
  await showNotification({ title: 'Moments', body: `Zo klinkt "${soundById(sound).label}"`, sound, color: '#D4643A' });
}

/**
 * Expo-pushtoken van dit toestel, zodat de server pushmeldingen kan sturen (ook als de app
 * dicht is). Vraagt een EAS-project-id (app.json → extra.eas.projectId, via `eas init`)
 * en een echte build: in Expo Go op Android lukt dit niet, dan geven we null terug en
 * vallen we terug op meldingen zolang de app open is.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    if ((await getPermission()) !== 'granted') return null;
    await ensureChannels(); // de kanalen moeten bestaan voor de server ernaar verwijst
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

export async function showNotification(n: NotifyInput): Promise<void> {
  if ((await getPermission()) !== 'granted') return;
  await ensureChannels();
  const file = soundById(n.sound).file;
  await Notifications.scheduleNotificationAsync({
    identifier: n.tag,
    content: {
      title: n.title,
      body: n.body,
      sound: file ?? 'default', // iOS en oudere Android-versies gebruiken dit veld
      color: n.color, // Android: accentkleur van de melding
    },
    // Meteen tonen, op het kanaal van het gekozen geluid (Android). Op iOS: gewoon meteen.
    trigger: Platform.OS === 'android' ? { channelId: channelId(n.sound) } : null,
  });
}
