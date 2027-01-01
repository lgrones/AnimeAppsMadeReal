import type { Fairy } from '@domain/fairy';

/** All positions in the picture count in this size. The recording is sharper. */
export const PICTURE = { width: 960, height: 540 };

type Point = readonly [x: number, y: number];

/**
 * Where four points of the app end up in the picture, read off from the anime. The upper two are at the left and right
 * edge of the screen, as far down as the disc in the corner reaches. The lower two are CAMERA_DEPTH units below them.
 */
export interface Camera {
    topLeft: Point;
    topRight: Point;
    bottomLeft: Point;
    bottomRight: Point;
}

export const CAMERA_DEPTH = 115;

export interface Line {
    fairy: Fairy;
    text: string;
}

export interface Shot {
    name: string;
    /** The parts of the reference clip that are shown, in seconds. Between them, nothing happens. */
    footage: readonly (readonly [start: number, end: number])[];
    camera: Camera;
    /** Fairies who speak before the shot, and whose messages are deleted again. That brings everybody close to where they stand in the anime. */
    warmUp: readonly Fairy[];
    /** Messages that are there from the beginning. */
    before: readonly Line[];
    /** Messages that arrive, at the second they do so in the reference clip. */
    arriving: readonly (Line & { at: number })[];
}

const LINES = {
    register: { fairy: 'inugami', text: 'あんたも登録しておいてね。\n今日みたいに連絡の行き違いが無いよ' },
    friends: { fairy: 'kodama', text: 'これから仲良くしてくださいね。\nよろしくお願いします。' },
    botamochi: { fairy: 'aobozu', text: '次こそはぼた餅食べてくださいね。\n有無は言わせない。' },
    birthday: { fairy: 'gyuki', text: 'ハッピーバースデー夏凛ちゃん！ 学校のことや部活のことでわからないことがあったらなんでも聞いてね。' },
    roger: { fairy: 'yoshiteru', text: '了解' },
    answered: { fairy: 'gyuki', text: 'わー返事が返ってきた' },
    response: { fairy: 'inugami', text: 'ふふふ、レスポンスいいじゃない' },
    yay: { fairy: 'gyuki', text: 'わーーーい 😊' },
    yayToo: { fairy: 'kodama', text: 'わーーーい 😊' },
    botamochiAgain: { fairy: 'aobozu', text: 'ぼた餅' },
    shutUp: { fairy: 'yoshiteru', text: 'うっさい!!' },
    laughing: { fairy: 'inugami', text: 'ぶはははははは 😆' },
} as const satisfies Record<string, Line>;

export const SHOTS: readonly Shot[] = [
    {
        name: 'welcome',
        footage: [[0.2, 1.9], [3.9, 5.4]],
        camera: { topLeft: [116, 170], topRight: [850, 170], bottomLeft: [113, 382], bottomRight: [851, 382] },
        warmUp: ['gyuki', 'yoshiteru', 'kodama', 'aobozu'],
        before: [LINES.register],
        arriving: [{ at: 0.73, ...LINES.friends }, { at: 4.18, ...LINES.botamochi }],
    },
    {
        name: 'birthday',
        footage: [[8.4, 10.2]],
        camera: { topLeft: [116, 150], topRight: [850, 150], bottomLeft: [113, 362], bottomRight: [851, 362] },
        warmUp: ['gyuki', 'kodama'],
        before: [LINES.register, LINES.friends, LINES.botamochi],
        arriving: [{ at: 8.48, ...LINES.birthday }],
    },
    {
        name: 'answers',
        footage: [[19.3, 20.5], [21.3, 24.25]],
        camera: { topLeft: [127, 40], topRight: [1080, 45], bottomLeft: [51, 260], bottomRight: [1064, 265] },
        warmUp: [],
        before: [LINES.birthday, LINES.roger, LINES.answered],
        arriving: [
            { at: 19.63, ...LINES.response },
            { at: 21.65, ...LINES.yay },
            { at: 22.65, ...LINES.yayToo },
            { at: 23.65, ...LINES.botamochiAgain },
        ],
    },
    {
        name: 'laughing',
        footage: [[27.7, 30.2]],
        camera: { topLeft: [127, 40], topRight: [1080, 45], bottomLeft: [51, 260], bottomRight: [1064, 265] },
        warmUp: ['inugami', 'gyuki'],
        before: [LINES.answered, LINES.response, LINES.yay, LINES.yayToo, LINES.botamochiAgain, LINES.shutUp],
        arriving: [{ at: 28.83, ...LINES.laughing }],
    },
];
