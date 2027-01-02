// Writes the sound of an arriving message into public. Only needed after changing it.
// Made after the one in episode 3 of the anime: a tap, the same tap again, and a lower note that echoes. Plain tones
// alone sound too clean, so they are roughened up, slightly overdriven and get a puff of noise.
import { writeFileSync } from 'node:fs';

const RATE = 48_000;
const LENGTH_MS = 250;
const FADE_OUT_MS = 40;
const PEAK = 0.35;

/** When it starts in ms, its pitch in Hz, how loud it is, and how many ms it takes to rise and to fade. */
const TONES = [
    // Tap
    [0, 1171, 0.59, 1.9, 6.9],
    [3, 1917, 0.13, 1, 13.4],
    [3, 2886, 0.21, 1, 3],
    [4, 5393, 0.08, 1, 4.6],

    // Tap
    [49, 1160, 0.55, 1.8, 7.6],
    [47, 3020, 0.06, 1, 13.1],

    // Note
    [63, 619, 0.61, 4.3, 11.5],
    [61, 1360, 0.16, 1, 16.5],
    [66, 3372, 0.39, 1, 4.9],
    [60, 3559, 0.19, 1, 4.5],
    [60, 787, 0.14, 1.8, 13.2],
    [67, 947, 0.06, 1, 40],
    [61, 2060, 0.07, 2, 12],

    // Echo
    [112, 637, 0.48, 19, 25.8],
    [132, 1349, 0.12, 1, 11.9],
    [108, 809, 0.11, 15, 25.5],
    [111, 938, 0.07, 13, 29],
    [135, 512, 0.19, 11.5, 15.3],
    [112, 1900, 0.05, 8, 14],
    [112, 2100, 0.06, 8, 14],
    [114, 2262, 0.05, 8, 14],
    [114, 2750, 0.04, 8, 12],
    [116, 3550, 0.04, 8, 12],
];

/** When it starts in ms, how loud it is, and how many ms it takes to rise and to fade. */
const PUFFS = [
    [0, 0.045, 1.5, 9],
    [48, 0.06, 1.5, 6],
    [108, 0.02, 14, 10],
];

/** The puffs lie between these two pitches. */
const PUFF_LOW = 1500;
const PUFF_HIGH = 2400;

/** How much the tones flicker, and how many times per second at most. */
const ROUGHNESS = 0.16;
const FLICKER = 180;

const OVERDRIVE = 1.1;

const COUNT = (RATE * LENGTH_MS) / 1000;

/** Noise that is the same every time, so the file only changes if something here does. */
const createNoise = seed => {
    let state = seed;

    return Array.from({ length: COUNT }, () => {
        state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;

        return state / 2 ** 31 - 1;
    });
};

const keepBelow = (pitch, sound) => {
    const share = 1 - Math.exp((-2 * Math.PI * pitch) / RATE);
    let value = 0;

    return sound.map(sample => (value += share * (sample - value)));
};

const keepAbove = (pitch, sound) => {
    const below = keepBelow(pitch, sound);

    return sound.map((sample, index) => sample - below[index]);
};

/** Brings noise to the same strength, however much of it was filtered out. */
const level = sound => {
    const strength = Math.sqrt(sound.reduce((sum, sample) => sum + sample ** 2, 0) / sound.length);

    return sound.map(sample => sample / strength);
};

const flicker = level(keepBelow(FLICKER, createNoise(1)));
const hiss = level(keepBelow(PUFF_HIGH, keepBelow(PUFF_HIGH, keepAbove(PUFF_LOW, createNoise(2)))));

/** Rises and fades, from 0 at the start to nearly 0 again. */
const swell = (since, rise, fade) => (since <= 0 ? 0 : (1 - Math.exp(-since / rise)) * Math.exp(-since / fade));

const toneAt = (ms, [start, pitch, loudness, rise, fade]) =>
    loudness * swell(ms - start, rise, fade) * Math.sin((2 * Math.PI * pitch * (ms - start)) / 1000);

const puffAt = (ms, [start, loudness, rise, fade]) => loudness * swell(ms - start, rise, fade);

const samples = Array.from({ length: COUNT }, (_, index) => {
    const ms = (index / RATE) * 1000;
    const end = Math.min(1, (LENGTH_MS - ms) / FADE_OUT_MS);

    const tones = TONES.reduce((sum, tone) => sum + toneAt(ms, tone), 0) * (1 + ROUGHNESS * flicker[index]);
    const puffs = PUFFS.reduce((sum, puff) => sum + puffAt(ms, puff), 0) * hiss[index];

    return end * (Math.tanh(OVERDRIVE * tones) / OVERDRIVE + puffs);
});

const loudest = Math.max(...samples.map(Math.abs));

const wav = Buffer.alloc(44 + samples.length * 2);

wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(1, 22); // Mono
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(samples.length * 2, 40);

for (const [index, sample] of samples.entries()) wav.writeInt16LE(Math.round((sample / loudest) * PEAK * 32_767), 44 + index * 2);

writeFileSync(new URL('../public/assets/arrival.wav', import.meta.url), wav);
