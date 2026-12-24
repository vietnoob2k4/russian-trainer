const KEY = "russo-chat-alerts";
const DEFAULTS = { sound: true, desktop: false };

/** What this browser does when something new arrives. */
export function readAlerts() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return DEFAULTS;
  }
}
export function saveAlerts(alerts) {
  try {
    localStorage.setItem(KEY, JSON.stringify(alerts));
  } catch {
    /* Optional preference storage. */
  }
}

let context = null;
function audioContext() {
  // Browsers keep a page silent until the first click or key.
  if (navigator.userActivation?.hasBeenActive === false) return null;
  context ||= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

/** Plays `[pitch, start, length]` notes; returns a function that stops them. */
function play(notes, volume) {
  const audio = audioContext();
  if (!audio) return () => {};
  const output = audio.createGain();
  output.gain.value = volume;
  output.connect(audio.destination);
  for (const [pitch, start, length] of notes) {
    const from = audio.currentTime + start;
    const note = audio.createOscillator();
    const shape = audio.createGain();
    note.frequency.value = pitch;
    shape.gain.setValueAtTime(0, from);
    shape.gain.linearRampToValueAtTime(1, from + 0.015);
    shape.gain.exponentialRampToValueAtTime(0.001, from + length);
    note.connect(shape).connect(output);
    note.start(from);
    note.stop(from + length);
  }
  return () => output.disconnect();
}

export const playMessage = () =>
  play(
    [
      [784, 0, 0.16],
      [1175, 0.09, 0.28],
    ],
    0.12,
  );

const RING_SECONDS = 45;
const MELODY = [
  [659, 0, 0.3],
  [784, 0.2, 0.3],
  [988, 0.4, 0.5],
  [784, 0.8, 0.5],
];
/**
 * Rings for an incoming call, or sounds like the other phone ringing. All of
 * it is planned at once: timers hardly run in a tab that is not in view.
 */
export function startRinging(isIncoming) {
  const every = isIncoming ? 2.4 : 4;
  const phrase = isIncoming ? MELODY : [[425, 0, 1.1]];
  const times = Array.from({ length: RING_SECONDS / every }, (_, i) => i);
  return play(
    times.flatMap((time) =>
      phrase.map(([pitch, start, length]) => [
        pitch,
        start + time * every,
        length,
      ]),
    ),
    isIncoming ? 0.16 : 0.05,
  );
}

const canNotify = () => typeof Notification !== "undefined";
/** Resolves to whether the browser lets the site show notifications. */
export const askToNotify = async () =>
  canNotify() && (await Notification.requestPermission()) === "granted";
export const mayNotify = () =>
  canNotify() && Notification.permission === "granted";

/** `tag` keeps several open tabs from showing the same thing twice. */
export function showNotification(title, { body, tag, onClick }) {
  if (!mayNotify()) return null;
  try {
    const notification = new Notification(title, {
      body,
      tag,
      icon: "/images/chat/default-hero.png",
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      onClick();
    };
    return notification;
  } catch {
    // Phones only show them through a service worker.
    return null;
  }
}
