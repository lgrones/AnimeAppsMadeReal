import '@presentation/styles/global.css';
import 'virtual:messenger-styles';
import { type CSSProperties, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Scene as SceneModel } from '@domain/scene';
import { Scene } from '@presentation/components/messenger/Scene';
import { Stars } from '@presentation/components/messenger/Stars';
import { matrixOf } from './camera';
import { type Camera, type Line, SHOTS } from './shots';

/** The widest the app gets on a desktop. There, text has the same size compared to the arcs as in the anime. */
const WIDTH = 600;
/** Lower than most phones. The fairies are as close to the messages as in the anime then. */
const HEIGHT = 825;

/** Moving parts are painted before the camera tilts them, and would get jagged edges. So they are painted larger. */
const ZOOM = 2;

const UNIT = (WIDTH / SceneModel.WIDTH) * ZOOM;
const SIZE = { width: WIDTH, height: HEIGHT, fullHeight: HEIGHT, textZoom: 1 };

const ignore = () => {};

let nextId = 0;

const messageOf = ({ fairy, text }: Line): Message =>
    ({ id: String(nextId++).padStart(6, '0'), uid: fairy, name: Fairy.look(fairy).hero, fairy, text, ts: 0 });

const Stage = ({ camera, messages }: { camera: Camera; messages: Message[] }) => {
    const { hubRadius } = SceneModel.layout(WIDTH, HEIGHT);

    const view: CSSProperties = { position: 'fixed', inset: 0, transform: matrixOf(camera, hubRadius, UNIT), transformOrigin: '0 0' };
    const phone: CSSProperties = { inset: '0 auto auto 0', margin: 0, width: WIDTH, height: HEIGHT, zoom: ZOOM };

    return (
        <div style={view}>
            <main className="phone" style={phone}>
                <Stars />
                <Suspense>
                    <Scene size={SIZE} messages={messages} isCurrent endId={null} onScrollTo={ignore} onSelectMessage={ignore} onOpenHistory={ignore} onReachOldest={ignore} />
                </Suspense>
            </main>
        </div>
    );
};

const root = createRoot(document.querySelector('#stage') as HTMLElement);

let camera: Camera | null = null;
let messages: Message[] = [];

const show = (changed: Message[]) => {
    messages = changed;

    if (camera) root.render(<Stage camera={camera} messages={messages} />);
};

/** When each fading or floating element was first seen, in ms. The browser would play them in real time. */
const births = new WeakMap<Animation, number>();

/** Fonts come in many small files, and lines break in the wrong places while one is missing. */
const loadEverything = async () => {
    const text = SHOTS.flatMap(({ before, arriving }) => [...before, ...arriving]).map(line => line.text).join('');
    const names = Fairy.ALL.map(fairy => Fairy.look(fairy).hero).join('');

    const fonts = new Set([...document.fonts].map(({ weight, family }) => `${weight} 12px "${family.replaceAll('"', '')}"`));

    await Promise.all([
        ...[...fonts].map(font => document.fonts.load(font, `${text}${names}履歴`)),
        ...Fairy.ALL.map(fairy => Object.assign(new Image(), { src: Fairy.look(fairy).icon }).decode()),
    ]);
};

/** What record.ts remote-controls. */
const showcase = {
    loadEverything,
    open: (from: Camera) => {
        camera = from;
        show([]);
    },
    add: (...lines: Line[]) => show([...messages, ...lines.map(messageOf)]),
    keepFirst: (count: number) => show(messages.slice(0, count)),
    /** Brings all CSS animations to the same moment as the clock that record.ts turns. */
    syncAnimations: (now: number) => {
        for (const animation of document.getAnimations()) {
            const isFloating = animation.effect?.getComputedTiming().iterations === Infinity;
            const birth = births.get(animation) ?? now;
            const time = isFloating ? now : now - birth;

            births.set(animation, birth);
            animation.pause();

            if (!isFloating && time >= Number(animation.effect?.getComputedTiming().endTime)) animation.finish();
            else animation.currentTime = time;
        }
    },
};

export type Showcase = typeof showcase;

Object.assign(window, { showcase });
