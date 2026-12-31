import { type MouseEvent, type PointerEvent, type WheelEvent, useEffect, useRef } from 'react';
import { type Position, Scroll, type Track } from '@domain/scroll';
import { prefersReducedMotion } from './useProgress';

const DRAG_THRESHOLD = 6;
/** A wheel that starts with at least this many pixels has notches. Trackpads start gently. */
const NOTCH_PIXELS = 45;
/** Some browsers report several notches at once, with about this many pixels each. */
const PIXELS_PER_NOTCH = 120;
const PIXELS_PER_LINE = 20;
/** Without news from the wheel for this long, it has stopped. */
const WHEEL_REST_MS = 120;
/** The speed of the finger is measured over this time. */
const SPEED_MS = 80;
/** After resting this long, the finger lets go without a push. */
const REST_MS = 50;
/** Time constants: how closely the chat follows the wheel, how quickly it snaps, and how slowly it runs out after a push. */
const WHEEL_MS = 50;
const SNAP_MS = 70;
const GLIDE_MS = 260;
/** Closer than this to its goal, in scene units, the chat has arrived. */
const ARRIVED = 0.5;

interface Drag {
    y: number;
    isMoving: boolean;
    samples: { y: number; time: number }[];
}

/** From the first turn of the wheel until it rests. */
interface Turn {
    hasNotches: boolean;
    startId: string;
    pixels: number;
}

/** Where the chat is heading on its own. */
interface Aim {
    goal: Position;
    time: number;
    /** Nothing comes after it, so the chat stops there. */
    isFinal: boolean;
}

interface Options {
    track: Track;
    /** Scene units per pixel. */
    unitsPerPixel: number;
    /** Where the chat is while nobody moves it, null if it is empty. */
    restingId: string | null;
    /** Follows every movement of the chat, by hand or gliding. */
    onMove: (position: Position) => void;
    /** The chat stands still again, with this message at the end. */
    onStop: (endId: string) => void;
}

/**
 * Safari on the iPhone can miss `touch-action: none` where animated layers lie on top. It then takes the finger
 * for its own scrolling and stops reporting it. React can't prevent that, because its touch listeners are passive.
 */
const keepFinger = (element: HTMLElement | null) => {
    const onTouchMove = (event: TouchEvent) => {
        if (event.cancelable) event.preventDefault();
    };

    element?.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => element?.removeEventListener('touchmove', onTouchMove);
};

/** Pixels per millisecond, positive when moving down. */
const speedOf = ({ samples }: Drag, now: number): number => {
    const last = samples.at(-1);
    if (!last || now - last.time > REST_MS) return 0;

    const first = samples.find(({ time }) => last.time - time <= SPEED_MS) ?? last;

    return last.time === first.time ? 0 : (last.y - first.y) / (last.time - first.time);
};

/**
 * Scrolls by dragging, trackpad or mouse wheel. The chat follows the finger, glides on when it lets go, and only
 * then snaps to a whole message. Pulling down brings back older ones, like in other chat apps.
 */
export const useScroll = (options: Options) => {
    const latest = useRef(options);
    const position = useRef<Position | null>(null);
    const drag = useRef<Drag | null>(null);
    const hasDragged = useRef(false);
    const turn = useRef<Turn | null>(null);
    const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
    const aim = useRef<Aim | null>(null);
    const frame = useRef(0);

    // The chat can change while it glides on.
    useEffect(() => {
        latest.current = options;
    });

    /** The chat stays where it is, maybe between two messages. */
    const hold = () => {
        cancelAnimationFrame(frame.current);
        clearTimeout(rest.current);
        aim.current = null;
        turn.current = null;
    };

    useEffect(() => hold, []);

    /** Where the chat is right now, also while nobody moves it. */
    const here = (): Position | null => {
        const { restingId } = latest.current;

        return position.current ?? (restingId === null ? null : { endId: restingId, offset: 0 });
    };

    const moveBy = (distance: number) => {
        const start = here();
        if (!start) return;

        position.current = Scroll.move(latest.current.track, start, distance);
        latest.current.onMove(position.current);
    };

    const stopAt = (endId: string) => {
        hold();
        position.current = null;
        latest.current.onStop(endId);
    };

    /** Covers the same share of the remaining way in the same time, so it slows down towards the goal. */
    const glide = (previous: number) => {
        frame.current = requestAnimationFrame(now => {
            const start = here();
            if (!aim.current || !start) return;

            const { goal, time, isFinal } = aim.current;
            const distance = Scroll.distance(latest.current.track, start, goal);

            if (isFinal && Math.abs(distance) < ARRIVED) {
                stopAt(goal.endId);

                return;
            }

            moveBy(distance * (1 - Math.exp(-Math.max(0, now - previous) / time)));
            glide(Math.max(now, previous));
        });
    };

    const headFor = (next: Aim) => {
        const start = here();
        if (!start) return;

        if (prefersReducedMotion()) {
            if (next.isFinal) stopAt(next.goal.endId);
            else moveBy(Scroll.distance(latest.current.track, start, next.goal));

            return;
        }

        const isGliding = aim.current !== null;

        aim.current = next;

        if (!isGliding) glide(performance.now());
    };

    /** `speed` is in scene units per millisecond. */
    const letGo = (speed: number) => {
        if (!position.current) return;

        const { track } = latest.current;
        const goal = Scroll.snap(track, Scroll.move(track, position.current, speed * GLIDE_MS));
        const distance = Scroll.distance(track, position.current, goal);

        // Starts as fast as the finger was, unless the nearest message lies the other way.
        const time = distance * speed > 0 ? Math.min(GLIDE_MS, Math.max(SNAP_MS, distance / speed)) : SNAP_MS;

        headFor({ goal, time, isFinal: true });
    };

    const endTurn = () => {
        const reached = aim.current?.goal ?? position.current;
        const finished = turn.current;

        turn.current = null;

        if (!finished || !reached) return;

        const { track } = latest.current;
        const { startId, pixels } = finished;
        const goal = Scroll.snap(track, reached);

        // A clear movement leads on by at least one message, even if that one is very thick.
        const isStuck = goal.endId === startId && Math.abs(pixels) >= NOTCH_PIXELS;

        headFor({ goal: isStuck ? { endId: Scroll.step(track, startId, Math.sign(pixels)), offset: 0 } : goal, time: SNAP_MS, isFinal: true });
    };

    /** `pixels` are positive towards older messages. */
    const turnBy = (pixels: number) => {
        const { track, unitsPerPixel } = latest.current;
        const start = here();
        if (!start || pixels === 0) return;

        turn.current ??= { hasNotches: Math.abs(pixels) >= NOTCH_PIXELS, startId: start.endId, pixels: 0 };
        turn.current.pixels += pixels;

        const { hasNotches } = turn.current;
        let goal = aim.current?.goal ?? start;

        if (hasNotches) {
            // One notch is one message, no matter how many pixels the browser reports for it.
            const notches = Math.max(1, Math.round(Math.abs(pixels) / PIXELS_PER_NOTCH));

            for (let notch = 0; notch < notches; notch += 1) goal = { endId: Scroll.step(track, goal.endId, Math.sign(pixels)), offset: 0 };
        } else {
            goal = Scroll.move(track, goal, pixels * unitsPerPixel);
        }

        clearTimeout(rest.current);

        rest.current = setTimeout(() => {
            if (hasNotches) turn.current = null;
            else endTurn();
        }, WHEEL_REST_MS);

        // At the end of the chat there is nowhere to go.
        const isMoving = position.current !== null || Scroll.distance(track, start, goal) !== 0;

        if (isMoving) headFor({ goal, time: hasNotches ? SNAP_MS : WHEEL_MS, isFinal: hasNotches });
    };

    /** Ends the gliding right here. */
    const stop = () => {
        if (position.current) stopAt(position.current.endId);
    };

    const endDrag = (event: PointerEvent, isCancelled: boolean) => {
        if (!event.isPrimary || !drag.current) return;

        const speed = isCancelled ? 0 : speedOf(drag.current, event.timeStamp);
        const { isMoving } = drag.current;

        drag.current = null;

        if (isMoving) letGo(speed * options.unitsPerPixel);
    };

    const handlers = {
        ref: keepFinger,
        onWheel: (event: WheelEvent) => {
            // With Ctrl, and when pinching on a trackpad, the browser zooms.
            if (event.ctrlKey || drag.current?.isMoving) return;

            turnBy(-event.deltaY * (event.deltaMode === 1 ? PIXELS_PER_LINE : 1));
        },
        onPointerDown: (event: PointerEvent) => {
            if (!event.isPrimary) return;

            // A finger on the gliding chat holds it, and doesn't open the message below.
            const isGliding = position.current !== null;

            hold();

            if (isGliding) event.currentTarget.setPointerCapture(event.pointerId);

            hasDragged.current = isGliding;
            drag.current = { y: event.clientY, isMoving: isGliding, samples: [] };
        },
        onPointerMove: (event: PointerEvent) => {
            if (!event.isPrimary || !drag.current || event.buttons === 0) return;

            const { clientY: y, timeStamp: time } = event;

            if (!drag.current.isMoving) {
                if (Math.abs(y - drag.current.y) < DRAG_THRESHOLD) return;

                event.currentTarget.setPointerCapture(event.pointerId);
                hasDragged.current = true;
                // From here on, so that the chat doesn't jump by the threshold.
                drag.current = { y, isMoving: true, samples: [{ y, time }] };

                return;
            }

            moveBy((y - drag.current.y) * options.unitsPerPixel);

            const samples = drag.current.samples.filter(sample => time - sample.time <= SPEED_MS);

            drag.current = { y, isMoving: true, samples: [...samples, { y, time }] };
        },
        onPointerUp: (event: PointerEvent) => endDrag(event, false),
        onPointerCancel: (event: PointerEvent) => endDrag(event, true),
        // The click after a drag must not open the message under the finger.
        onClickCapture: (event: MouseEvent) => {
            if (hasDragged.current) event.stopPropagation();

            hasDragged.current = false;
        },
    };

    return { handlers, stop };
};
