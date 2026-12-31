import { Arc, type PlacedArc } from '@domain/arc';
import { Message } from '@domain/message';
import styles from './Scene.module.css';

interface Props {
    arc: PlacedArc;
    /** 1 while the arc is still outside the screen, 0 once it is in place. */
    remaining: number;
    onSelect: (message: Message) => void;
}

const BORDER = 3;

export const MessageArc = ({ arc, remaining, onSelect }: Props) => {
    const { message, lines, thickness } = arc;
    const id = `arc${message.id}`;
    const cap = Arc.capCenter(arc);
    const band = Arc.bandPath(arc);

    return (
        <g className={styles['arc']} transform={`rotate(${-90 * remaining})`} onClick={() => onSelect(message)}>
            <path d={band} stroke="#fff" strokeWidth={thickness} strokeLinecap="round" />
            <path d={band} stroke={`url(#arc-${message.fairy})`} strokeWidth={thickness - BORDER} strokeLinecap="round" />
            <circle cx={cap.x} cy={cap.y} r={(thickness - BORDER) / 2} fill={`url(#cap-${message.fairy})`} stroke="#fff" strokeWidth={BORDER / 2} />

            <path id={`${id}-byline`} d={Arc.bylinePath(arc)} />
            <text className={styles['byline']} fontSize={Arc.BYLINE_SIZE}>
                <textPath href={`#${id}-byline`}>{`${message.name} · ${Message.timeLabel(message)}`}</textPath>
            </text>
            {lines.map((line, index) => (
                <g key={index}>
                    <path id={`${id}-${index}`} d={Arc.linePath(arc, index)} />
                    <text className={styles['line']} fontSize={Arc.TEXT_SIZE}>
                        <textPath href={`#${id}-${index}`}>{line}</textPath>
                    </text>
                </g>
            ))}
        </g>
    );
};
