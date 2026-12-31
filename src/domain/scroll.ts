import type { Message } from './message';

/** Where a reader is in the chat, also between two messages. All distances are in scene units. */
export interface Position {
    /** The last message in sight. */
    endId: string;
    /** How far it has been pushed out already, to make room for older ones. */
    offset: number;
}

/** The messages as a track to scroll along. */
export interface Track {
    messages: Message[];
    thicknessOf: (message: Message) => number;
    /** How much of the track is in sight at once. */
    space: number;
}

const indexOf = ({ messages }: Track, endId: string): number => messages.findLastIndex(message => message.id <= endId);

const thicknessAt = ({ messages, thicknessOf }: Track, index: number): number => {
    const message = messages[index];

    return message ? thicknessOf(message) : 0;
};

/** Whether older messages are still hidden while `index` is the last one in sight. */
const canGoBack = (track: Track, index: number): boolean => {
    let filled = 0;

    for (let current = index; current >= 0; current -= 1) {
        filled += thicknessAt(track, current);

        if (filled > track.space) return true;
    }

    return false;
};

/** Moves towards older messages, or towards newer ones if `distance` is negative. Stops at both ends. */
const move = (track: Track, { endId, offset }: Position, distance: number): Position => {
    const last = track.messages.length - 1;
    let index = indexOf(track, endId);
    let rest = offset + distance;

    while (rest < 0 && index < last) {
        index += 1;
        rest += thicknessAt(track, index);
    }

    while (rest >= thicknessAt(track, index) && canGoBack(track, index)) {
        rest -= thicknessAt(track, index);
        index -= 1;
    }

    return { endId: track.messages[index]?.id ?? endId, offset: canGoBack(track, index) ? Math.max(0, rest) : 0 };
};

/** The last message in sight after moving by one message: 1 towards older ones, -1 towards newer ones. */
const step = (track: Track, endId: string, direction: number): string => {
    const index = indexOf(track, endId);
    if (direction > 0 && !canGoBack(track, index)) return endId;

    return track.messages[index - direction]?.id ?? endId;
};

/** How much of the way to the message before has been covered, from 0 to 1. */
const shareOf = (track: Track, { endId, offset }: Position): number => {
    const thickness = thicknessAt(track, indexOf(track, endId));

    return thickness === 0 ? 0 : Math.min(1, offset / thickness);
};

/** The nearest position with a whole message at the end. */
const snap = (track: Track, position: Position): Position => {
    const index = indexOf(track, position.endId);
    const nearest = shareOf(track, position) < 0.5 ? index : index - 1;

    return { endId: track.messages[nearest]?.id ?? position.endId, offset: 0 };
};

/** How far to move to get from one position to another. */
const distance = (track: Track, from: Position, to: Position): number => {
    const [start, end] = [indexOf(track, from.endId), indexOf(track, to.endId)];
    let between = 0;

    for (let index = Math.min(start, end) + 1; index <= Math.max(start, end); index += 1) between += thicknessAt(track, index);

    return (end <= start ? between : -between) + to.offset - from.offset;
};

export const Scroll = { indexOf, move, step, shareOf, snap, distance };
