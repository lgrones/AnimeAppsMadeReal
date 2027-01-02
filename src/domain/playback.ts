import type { Message } from './message';

/** One animated change of the chat: some messages come, some go, the others make room or close the gap. */
export interface Step {
    from: Message[];
    to: Message[];
    duration: number;
    /** Nothing has changed, the reader only looks at another part of the chat. */
    isScrolling: boolean;
}

/** As long as in the anime. The sound of an arrival fits into it. */
const ARRIVAL_MS = 280;
const QUICK_ARRIVAL_MS = 200;
const DELETION_MS = 400;
const SCROLL_MS = 220;
/** From this many waiting messages on, they arrive quicker. */
const BUSY = 3;
const MAX_WAITING = 10;

const idsOf = (messages: Message[]): Set<string> => new Set(messages.map(message => message.id));

/**
 * The next step from what is `shown` to all `messages` up to `endId`, or null if there is nothing to do.
 *
 * New messages arrive one after another, so none cuts off the animation of the one before. When people
 * write at the same moment, a message can also land before one that is already there. After a long time in
 * a background tab only the last few are played, the others are simply there.
 */
const next = (shown: Message[], messages: Message[], endId: string | null, seen: ReadonlySet<string>): Step | null => {
    const target = endId === null ? messages : messages.filter(message => message.id <= endId);
    const targetIds = idsOf(target);
    const shownIds = idsOf(shown);

    const [oldest] = shown;
    if (!oldest) return target.length > 0 ? { from: [], to: target, duration: ARRIVAL_MS, isScrolling: false } : null;

    const removed = shown.filter(message => !targetIds.has(message.id));
    const added = target.filter(message => !shownIds.has(message.id));

    if (removed.length === 0 && added.length === 0) return null;

    // Older messages load out of sight, under the green disc.
    const older = added.filter(message => message.id < oldest.id);
    const newer = added.filter(message => message.id >= oldest.id);
    const known = newer.filter(message => seen.has(message.id));

    const from = [...older, ...shown];

    if (known.length > 0) return { from, to: merge(target, from, known), duration: SCROLL_MS, isScrolling: true };

    if (newer.length > 0) {
        const skipped = newer.slice(0, Math.max(0, newer.length - MAX_WAITING));
        const arriving = newer.slice(skipped.length, skipped.length + 1);
        const start = [...from, ...skipped].toSorted((a, b) => (a.id < b.id ? -1 : 1));

        return { from: start, to: merge(target, start, arriving), duration: newer.length > BUSY ? QUICK_ARRIVAL_MS : ARRIVAL_MS, isScrolling: false };
    }

    const existing = idsOf(messages);
    const isDeletion = removed.some(message => !existing.has(message.id));

    return { from, to: merge(target, from, []), duration: isDeletion ? DELETION_MS : SCROLL_MS, isScrolling: !isDeletion };
};

/** Whoever comes into a chat finds everything in its place. */
const enter = (messages: Message[]): Step => ({ from: messages, to: messages, duration: 0, isScrolling: false });

/** After scrolling by hand everything is in place already. Only the fairies still move. */
const rest = (messages: Message[], endId: string): Step => {
    const shown = messages.filter(message => message.id <= endId);

    return { from: shown, to: shown, duration: SCROLL_MS, isScrolling: true };
};

/** The way from `endId` as the last message to the one before it. Whoever scrolls by hand is somewhere on it. */
const stepBack = (messages: Message[], endId: string): Step => {
    const from = messages.filter(message => message.id <= endId);

    return { from, to: from.slice(0, -1), duration: 0, isScrolling: true };
};

/** The message that arrives in this step, or null if it is about something else. */
const arrivalOf = ({ from, to, duration, isScrolling }: Step): Message | null => {
    if (isScrolling || duration === 0) return null;

    const present = idsOf(from);

    return to.find(message => !present.has(message.id)) ?? null;
};

/** The part of `target` that is there already or comes now. */
const merge = (target: Message[], present: Message[], coming: Message[]): Message[] => {
    const ids = idsOf([...present, ...coming]);

    return target.filter(message => ids.has(message.id));
};

export const Playback = { next, enter, rest, stepBack, arrivalOf };
