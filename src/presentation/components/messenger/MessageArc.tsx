import { memo } from 'react';
import { Arc, type PlacedArc } from '@domain/arc';
import { Message } from '@domain/message';
import styles from './Scene.module.css';

interface Props {
    arc: PlacedArc;
    /** No other arc lies around this one. */
    isOutermost: boolean;
    onSelect: (message: Message) => void;
}

/** Every arc and every circle has a border of its own. Where two of them touch, the line is twice as wide. */
const BORDER = 1.8;
/** Keeps the sky from shining through between two arcs. */
const OVERLAP = 0.4;
/** Arcs on the move are a little too thin. This much white below the next arc hides the gap between them. */
const HIDDEN_EDGE = 12;

export const MessageArc = memo(({ arc, isOutermost, onSelect }: Props) => {
    const { message, lines, scale, thickness } = arc;
    const id = `arc${message.id}`;
    const cap = Arc.capCenter(arc);
    const band = Arc.bandPath(arc);

    return (
        <g className={styles['arc']} onClick={() => onSelect(message)}>
            {!isOutermost && <path d={Arc.edgePath(arc)} stroke="#fff" strokeWidth={2 * HIDDEN_EDGE} />}
            <path d={band} stroke="#fff" strokeWidth={thickness + OVERLAP} strokeLinecap="round" />
            <path d={band} stroke={`url(#arc-${message.fairy})`} strokeWidth={thickness - 2 * BORDER} strokeLinecap="round" />
            <circle cx={cap.x} cy={cap.y} r={thickness / 2} fill="#fff" />
            <circle cx={cap.x} cy={cap.y} r={thickness / 2 - BORDER} fill={`url(#arc-${message.fairy})`} />

            {lines.map((line, index) => (
                <g key={index}>
                    <path id={`${id}-${index}`} d={Arc.linePath(arc, index)} />
                    <text className={styles['line']} lang={Message.languageOf(message)} fontSize={Arc.TEXT_SIZE * scale}>
                        <textPath href={`#${id}-${index}`}>
                            {line}
                            {index === lines.length - 1 && <tspan className={styles['name']}>{Arc.NAME_GAP + message.name}</tspan>}
                        </textPath>
                    </text>
                </g>
            ))}
        </g>
    );
});
