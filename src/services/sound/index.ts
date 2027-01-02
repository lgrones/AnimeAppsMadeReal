import { live } from '../live';

const KEY = 'sound';
const ARRIVAL_URL = '/assets/arrival.wav';

/** A sound that comes later than this no longer fits what is on screen. */
const LATEST_MS = 150;

const readIsOn = () => localStorage.getItem(KEY) !== 'off';

let onChange = () => {};

/** Whether this device plays sounds. */
const isOn = live(readIsOn(), set => {
    onChange = () => set(readIsOn());
    onChange();

    return () => { onChange = () => {}; };
});

let player: { context: AudioContext; arrival: Promise<AudioBuffer | null> } | null = null;

const createPlayer = () => {
    // Music from other apps goes on, and a muted iPhone stays silent. Only Safari has this, and TypeScript doesn't know it.
    if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = 'ambient';

    const context = new AudioContext();

    const arrival = fetch(ARRIVAL_URL)
        .then(response => response.arrayBuffer())
        .then(data => context.decodeAudioData(data))
        // Without a connection the chat is simply silent.
        .catch(() => null);

    return { context, arrival };
};

/** Browsers only allow sounds after a click or a key. iPhones also want another one after a call, for example. */
const unlock = () => {
    if (!readIsOn()) return;

    player ??= createPlayer();
    player.context.resume().catch(() => {});
};

addEventListener('click', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });

const playArrival = async (latest = LATEST_MS) => {
    if (!player || !readIsOn()) return;

    const { context, arrival } = player;
    const asked = performance.now();

    // While sounds are not allowed, this waits until they are.
    const [buffer] = await Promise.all([arrival, context.resume()]);

    if (!buffer || performance.now() - asked > latest) return;

    const source = context.createBufferSource();

    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
};

/** Whoever turns it on hears right away what it is. */
const setIsOn = (next: boolean) => {
    localStorage.setItem(KEY, next ? 'on' : 'off');
    onChange();

    if (!next) return;

    unlock();
    playArrival(Infinity).catch(() => {});
};

export const Sound = { isOn, setIsOn, playArrival: () => void playArrival().catch(() => {}) };
