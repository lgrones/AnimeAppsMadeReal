import { type MouseEvent, type PointerEvent, type WheelEvent, useRef } from 'react';

const DRAG_THRESHOLD = 6;
/** Dragging or scrolling this far moves the chat by one message. */
const PIXELS_PER_MESSAGE = 45;

/**
 * Scrolls by wheel or by dragging, always by whole messages. Pulling down brings back older ones, like in
 * other chat apps: `onScroll` then gets a positive number.
 */
export const useScroll = (onScroll: (count: number) => void) => {
    const drag = useRef<{ y: number; isMoving: boolean } | null>(null);
    const wheel = useRef(0);

    return {
        // One notch of a mouse wheel is one message, no matter how many pixels the browser reports for it.
        onWheel: (event: WheelEvent) => {
            wheel.current -= event.deltaY * (event.deltaMode === 1 ? 20 : 1);

            if (Math.abs(wheel.current) < PIXELS_PER_MESSAGE) return;

            onScroll(Math.sign(wheel.current));
            wheel.current = 0;
        },
        onPointerDown: (event: PointerEvent) => {
            drag.current = { y: event.clientY, isMoving: false };
        },
        onPointerMove: (event: PointerEvent) => {
            if (!drag.current || event.buttons === 0) return;

            const distance = event.clientY - drag.current.y;

            if (!drag.current.isMoving) {
                if (Math.abs(distance) < DRAG_THRESHOLD) return;

                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current.isMoving = true;
            }

            const count = Math.trunc(distance / PIXELS_PER_MESSAGE);
            if (count === 0) return;

            onScroll(count);
            drag.current.y += count * PIXELS_PER_MESSAGE;
        },
        // The click after a drag must not open the message under the finger.
        onClickCapture: (event: MouseEvent) => {
            if (drag.current?.isMoving) event.stopPropagation();

            drag.current = null;
        },
    };
};
