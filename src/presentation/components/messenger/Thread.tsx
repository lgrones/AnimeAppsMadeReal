import type { CSSProperties } from 'react';
import type { Point } from '@domain/arc';
import type { Fairy } from '@domain/fairy';
import type { SceneLayout } from '@domain/scene';
import { FLOAT_HEIGHT, floatDelay, keepInStep } from './floating';
import { Layer } from './Layer';
import styles from './Thread.module.css';

interface Props {
    size: Pick<SceneLayout, 'width' | 'height'>;
    /** The start of the newest arc. */
    from: Point;
    /** The fairy that sent it. */
    to: Point;
    fairy: Fairy;
    /** How much of the way to the fairy it has come, from 0 to 1. */
    reach: number;
    opacity: number;
}

/**
 * Transformation that keeps `from` in place and moves `to` down by FLOAT_HEIGHT. The browser can play it
 * together with the floating fairy, without drawing the line again.
 */
const followFairy = (from: Point, to: Point) => {
    const x = to.x - from.x;
    const y = to.y - from.y;
    const share = FLOAT_HEIGHT / (x * x + y * y);

    return { '--lean': x * share, '--stretch': 1 + y * share };
};

/** The white line from the newest message to its fairy. Needs the message as key, to start over in step with the next fairy. */
export const Thread = ({ size, from, to, fairy, reach, opacity }: Props) => {
    const style = { ...followFairy(from, to), '--x': from.x, '--y': from.y, '--delay': floatDelay(fairy), opacity } as CSSProperties;

    return (
        <div ref={keepInStep} className={styles['thread']} style={style}>
            <Layer size={size}>
                <line x1={from.x} y1={from.y} x2={from.x + (to.x - from.x) * reach} y2={from.y + (to.y - from.y) * reach} />
            </Layer>
        </div>
    );
};
