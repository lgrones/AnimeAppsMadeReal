import { memo } from 'react';
import { Arc, type PlacedArc } from '@domain/arc';
import type { Message } from '@domain/message';
import styles from './Scene.module.css';

interface Props {
    arc: PlacedArc;
    onSelect: (message: Message) => void;
}

const BORDER = 3;

export const MessageArc = memo(({ arc, onSelect }: Props) => {
    const { message, lines, thickness } = arc;
    const id = `arc${message.id}`;
    const cap = Arc.capCenter(arc);
    const band = Arc.bandPath(arc);

    return (
        <g className={styles['arc']} onClick={() => onSelect(message)}>
            {/* A little wider than the arc, so no gap shows between the borders of two arcs. */}
            <path d={band} stroke="#fff" strokeWidth={thickness + 1} strokeLinecap="round" />
            <path d={band} stroke={`url(#arc-${message.fairy})`} strokeWidth={thickness - BORDER} strokeLinecap="round" />
            <circle cx={cap.x} cy={cap.y} r={(thickness - BORDER) / 2} fill={`url(#arc-${message.fairy})`} stroke="#fff" strokeWidth={BORDER / 2} />

            {lines.map((line, index) => (
                <g key={index}>
                    <path id={`${id}-${index}`} d={Arc.linePath(arc, index)} />
                    <text className={styles['line']} fontSize={Arc.TEXT_SIZE}>
                        <textPath href={`#${id}-${index}`}>
                            {line}
                            {index === lines.length - 1 && <tspan className={styles['name']}>{`\u2003${message.name}`}</tspan>}
                        </textPath>
                    </text>
                </g>
            ))}
        </g>
    );
});
