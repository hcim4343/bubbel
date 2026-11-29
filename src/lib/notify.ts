/**
 * notify.ts – meldingen tonen, versie voor WEB (de browser).
 *
 * Er bestaat ook notify.native.ts met dezelfde functies voor Android/iOS; Expo kiest
 * automatisch het juiste bestand per platform.
 *
 * Op web gebruiken we de meldingen van de browser (Notification API):
 * - werkt alleen zolang de pagina open staat (tabblad mag op de achtergrond zijn);
 * - browsers laten geen eigen meldingsgeluid of kleur toe. Daarom zetten we de
 *   melding zelf stil en spelen we het gekozen geluid af in de pagina.
 */
import { Asset } from 'expo-asset';
import { SOUND_ASSETS, SoundId } from './sounds';

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

/** Wat er in een melding komt. */
export interface NotifyInput {
  title: string;
  body: string;
  sound: SoundId; // 'standaard' = het gewone geluid van het toestel/de browser
  color: string; // accentkleur (alleen op Android zichtbaar)
  tag?: string; // unieke code, zodat dezelfde melding niet dubbel verschijnt
}

/** Kan deze browser meldingen tonen? */
const supported = () => typeof window !== 'undefined' && 'Notification' in window;

/** Huidige toestemming voor meldingen. */
export async function getPermission(): Promise<Permission> {
  if (!supported()) return 'unsupported';
  return Notification.permission as Permission;
}

/** Vraagt toestemming (toont de "Toestaan / Blokkeren"-vraag van de browser). */
export async function requestPermission(): Promise<Permission> {
  if (!supported()) return 'unsupported';
  return (await Notification.requestPermission()) as Permission;
}

/** Speelt een meldingsgeluid af in de pagina (niets voor 'standaard'). */
export async function playSound(sound: SoundId): Promise<void> {
  const mod = SOUND_ASSETS[sound];
  if (!mod) return;
  try {
    const uri = Asset.fromModule(mod).uri;
    await new Audio(uri).play();
  } catch {
    // Sommige browsers blokkeren geluid tot je ergens op de pagina tikte; dan maar zonder geluid.
  }
}

/**
 * Pushtoken van dit toestel voor echte pushmeldingen. Op web (nog) niet ondersteund:
 * daar krijg je meldingen zolang de pagina open staat.
 */
export async function getPushToken(): Promise<string | null> {
  return null;
}

/** Toont een melding. Doet niets als er geen toestemming is. */
export async function showNotification(n: NotifyInput): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  const custom = n.sound !== 'standaard';
  // Met een eigen geluid zetten we de browsermelding stil en spelen we het geluid zelf.
  new Notification(n.title, { body: n.body, tag: n.tag, silent: custom });
  if (custom) await playSound(n.sound);
}
