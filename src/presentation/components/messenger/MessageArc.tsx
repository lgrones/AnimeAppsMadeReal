import { memo } from 'react';
import { Arc, type PlacedArc } from '@domain/arc';
import { ArcText } from '@domain/arcText';
import { Message } from '@domain/message';
import { measureText } from './measureText';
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

/** Compared to the text of the message. */
const NAME_SIZE = 0.78;
const MARK_SIZE = 0.62;
/** Between the name and the letters of the mark, with the round end of its plate in between. */
const MARK_GAP = 8;
const PLATE = 10;

/** Emoji can't have the outline of the text, because Firefox then doesn't draw them at all. */
const withPlainEmoji = (line: string) =>
    ArcText.splitEmoji(line).map((part, index) => (index % 2 === 1 ? <tspan key={index} className={styles['emoji']}>{part}</tspan> : part));

interface FadeProps {
    id: string;
    arc: PlacedArc;
    color: string;
}

/** Lets the last line of a message that goes on run out into nothing. */
const Fade = ({ id, arc, color }: FadeProps) => {
    const last = arc.lines.length - 1;
    const { start, end } = Arc.lineEnds(arc, last, measureText(arc.lines[last] ?? '') * arc.scale);

    return (
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
            <stop offset="0.1" stopColor={color} />
            <stop offset="0.95" stopColor={color} stopOpacity="0" />
        </linearGradient>
    );
};

interface MarkProps {
    arc: PlacedArc;
    /** Everything in front of it on the last line. */
    line: string;
}

/** The mark behind the name, on a plate that bends with the arc. A name can't look like that. */
const Mark = ({ arc, line }: MarkProps) => {
    const { message, mark, scale } = arc;
    const from = (measureText(line) + measureText(Arc.NAME_GAP + message.name) * NAME_SIZE + MARK_GAP) * scale;
    const size = Arc.TEXT_SIZE * MARK_SIZE * scale;
    const plate = Arc.platePath(arc, arc.lines.length - 1, { from, to: from + measureText(mark) * MARK_SIZE * scale, size });
    if (!plate) return null;

    return (
        <>
            <path d={plate} className={styles['plate']} strokeWidth={PLATE * scale} strokeLinecap="round" />
            <text className={styles['mark']} fontSize={size}>
                <textPath href={`#arc${message.id}-${arc.lines.length - 1}`} startOffset={from}>{mark}</textPath>
            </text>
        </>
    );
};

export const MessageArc = memo(({ arc, isOutermost, onSelect }: Props) => {
    const { message, lines, isCut, mark, scale, thickness } = arc;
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

            {lines.map((line, index) => {
                const isLast = index === lines.length - 1;
                const isFading = isCut && isLast;
                const look = { lang: Message.languageOf(message), fontSize: Arc.TEXT_SIZE * scale };

                return (
                    <g key={index}>
                        <path id={`${id}-${index}`} d={Arc.linePath(arc, index)} />
                        {isFading && (
                            <>
                                <Fade id={`${id}-text`} arc={arc} color="#1f2426" />
                                <Fade id={`${id}-outline`} arc={arc} color="#fff" />
                                <text className={styles['line']} style={{ fill: `url(#${id}-text)`, stroke: `url(#${id}-outline)` }} {...look}>
                                    <textPath href={`#${id}-${index}`}>{withPlainEmoji(line)}</textPath>
                                </text>
                            </>
                        )}
                        <text className={styles['line']} {...look}>
                            <textPath href={`#${id}-${index}`}>
                                {isFading ? <tspan className={styles['gap']}>{line}</tspan> : withPlainEmoji(line)}
                                {isLast && <tspan className={styles['name']} fontSize={`${NAME_SIZE}em`}>{Arc.NAME_GAP + message.name}</tspan>}
                            </textPath>
                        </text>
                        {isLast && mark && <Mark arc={arc} line={line} />}
                    </g>
                );
            })}
        </g>
    );
});
