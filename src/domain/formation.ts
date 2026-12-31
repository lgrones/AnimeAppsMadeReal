import { Fairy } from './fairy';

/**
 * Who stands where. A phone is too narrow for five fairies side by side, so as in the anime only every
 * second place (0, 2, 4) is in front, right at the arcs. The places between them are further back.
 */
export type Formation = readonly Fairy[];

const START: Formation = Fairy.ALL;

const isInFront = (place: number): boolean => place % 2 === 0;

/**
 * Brings the speaking fairy to the front by swapping it with a neighbor. If possible not with the one
 * who spoke before, so two who talk to each other both stay in front.
 */
const bringToFront = (formation: Formation, speaker: Fairy, previousSpeaker: Fairy | null): Formation => {
    const place = formation.indexOf(speaker);
    if (isInFront(place)) return formation;

    const [left, right] = [place - 1, place + 1];
    const target = formation[right] === previousSpeaker ? left : right;

    return formation.map((fairy, index) => {
        if (index === target) return speaker;
        if (index === place) return formation[target] ?? fairy;

        return fairy;
    });
};

export const Formation = { START, isInFront, bringToFront };
