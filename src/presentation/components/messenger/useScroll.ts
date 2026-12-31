import { type MouseEvent, type PointerEvent, type WheelEvent, useRef, useState } from 'react';
import { Scene } from '@domain/scene';

const DRAG_THRESHOLD = 6;

/** Scrolls by wheel or by dragging. Pulling down brings back older messages, like in other chat apps. */
export const useScroll = (max: number, unitsPerPixel: number) => {
    const [wanted, setWanted] = useState(0);
    const drag = useRef<{ y: number; isMoving: boolean } | null>(null);
    const scroll = Scene.clamp(wanted, 0, max);

    const scrollBy = (pixels: number) => setWanted(current => Scene.clamp(Scene.clamp(current, 0, max) + pixels * unitsPerPixel, 0, max));

    const handlers = {
        onWheel: (event: WheelEvent) => scrollBy(-event.deltaY * (event.deltaMode === 1 ? 20 : 1)),
        onPointerDown: (event: PointerEvent) => {
            drag.current = { y: event.clientY, isMoving: false };
        },
        onPointerMove: (event: PointerEvent) => {
            if (!drag.current || event.buttons === 0) return;

            const distance = event.clientY - drag.current.y;
            if (!drag.current.isMoving && Math.abs(distance) < DRAG_THRESHOLD) return;
            if (!drag.current.isMoving) event.currentTarget.setPointerCapture(event.pointerId);

            scrollBy(distance);
            drag.current = { y: event.clientY, isMoving: true };
        },
        // The click after a drag must not open the message under the finger.
        onClickCapture: (event: MouseEvent) => {
            if (drag.current?.isMoving) event.stopPropagation();

            drag.current = null;
        },
    };

    return { scroll, handlers, scrollToNewest: () => setWanted(0) };
};
