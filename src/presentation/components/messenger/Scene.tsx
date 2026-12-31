import { type CSSProperties, use, useMemo } from 'react';
import { Arc, type PlacedArc, type TextLayout } from '@domain/arc';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Scene as SceneModel } from '@domain/scene';
import { Contrails } from './Contrails';
import { Fairies } from './Fairies';
import { Hub } from './Hub';
import { Layer } from './Layer';
import { fontReady, measureText } from './measureText';
import { MessageArc } from './MessageArc';
import styles from './Scene.module.css';
import { Thread } from './Thread';
import { useArrivals } from './useArrivals';
import { useFormation } from './useFormation';
import type { Size } from './useElementSize';
import { useScroll } from './useScroll';

interface Props {
    size: Size;
    messages: Message[];
    onSelectMessage: (message: Message) => void;
    onOpenHistory: () => void;
    onReachOldest: () => void;
}

const arcCache = new Map<string, Arc>();

/** Breaking text into lines is slow, so it happens only once per message and text size. */
const arcOf = (message: Message, text: TextLayout): Arc => {
    const key = `${message.id} ${text.scale} ${text.maxRadius}`;
    const arc = arcCache.get(key) ?? Arc.create(message, text, measureText);

    arcCache.set(key, arc);

    return arc;
};

export const Scene = ({ size, messages, onSelectMessage, onOpenHistory, onReachOldest }: Props) => {
    use(fontReady);

    const layout = useMemo(() => SceneModel.layout(size.width, size.height), [size.width, size.height]);
    const { height, hubRadius, maxRadius, text } = layout;
    const { arrived, arrivingId, remaining } = useArrivals(messages);
    const arcs = useMemo(() => arrived.map(message => arcOf(message, text)), [arrived, text]);
    const maxScroll = Arc.maxScroll(arcs, hubRadius, maxRadius);
    const { scroll, handlers } = useScroll(maxScroll, SceneModel.WIDTH / size.width);
    const placed = useMemo(() => Arc.stack(arcs, hubRadius, maxRadius, scroll), [arcs, hubRadius, maxRadius, scroll]);

    const newest = arcs.at(-1)?.message ?? null;
    const shifts = useMemo(() => (arrivingId ? Arc.shifts(arrivingId, arcs, hubRadius, maxRadius) : null), [arrivingId, arcs, hubRadius, maxRadius]);

    /** How far the arc of a message still has to sweep: 1 to 0. */
    const sweepOf = (message: Message): number => (!arrivingId || message.id === arrivingId ? remaining : 0);

    /** The arriving arc sweeps in, the others move to make room. */
    const movement = (arc: PlacedArc): string | undefined => {
        if (sweepOf(arc.message) > 0) return `rotate(${-90 * remaining}deg)`;

        const distance = (shifts?.get(arc.message.id) ?? 0) * remaining;

        return distance !== 0 ? `scale(${1 + distance / Arc.middleRadius(arc)})` : undefined;
    };

    const newestArc = placed.at(-1);
    const lineStart = newestArc && Arc.sweep(Arc.capCenter(newestArc), sweepOf(newestArc.message));
    const { before, after } = useFormation(newest?.fairy ?? null, `${newest?.id} ${arrivingId}`);
    const fairyCenter = (fairy: Fairy) => SceneModel.fairyCenter(fairy, before, after, 1 - remaining, layout);
    const lineEnd = newest && fairyCenter(newest.fairy);

    const loadOlderWhenNear = () => {
        if (scroll > maxScroll - 200) onReachOldest();
    };

    return (
        <div className={styles['scene']} style={{ '--unit': `${size.width / SceneModel.WIDTH}px` } as CSSProperties}>
            <Contrails layout={layout} />
            <div
                className={styles['arcs']}
                style={scroll > 0 ? { clipPath: `circle(calc(${maxRadius} * var(--unit)) at 0 0)` } : undefined}
                {...handlers}
                onWheel={event => {
                    handlers.onWheel(event);
                    loadOlderWhenNear();
                }}
                onPointerUp={loadOlderWhenNear}
            >
                <Layer height={height}>
                    <defs>
                        {Fairy.ALL.map(fairy => {
                            const [from, to] = Fairy.look(fairy).arc;

                            return (
                                <linearGradient key={fairy} id={`arc-${fairy}`}>
                                    <stop offset="0" stopColor={from} />
                                    <stop offset="1" stopColor={to} />
                                </linearGradient>
                            );
                        })}
                    </defs>
                </Layer>
                {scroll === 0 && newest && lineStart && lineEnd && (
                    <Thread key={newest.fairy} height={height} from={lineStart} to={lineEnd} fairy={newest.fairy} />
                )}
                {scroll === 0 && newestArc && (
                    <div className={styles['shadow']}>
                        <Layer height={height} transform={movement(newestArc)}>
                            <path d={Arc.bandPath(newestArc)} strokeWidth={newestArc.thickness} strokeLinecap="round" />
                        </Layer>
                    </div>
                )}
                {placed
                    .filter(arc => Arc.isVisible(arc, hubRadius, maxRadius))
                    .map(arc => (
                        <Layer key={arc.message.id} height={height} transform={movement(arc)}>
                            <MessageArc arc={arc} onSelect={onSelectMessage} />
                        </Layer>
                    ))}
                <Layer height={height}>
                    <Hub radius={hubRadius} onOpenHistory={onOpenHistory} />
                </Layer>
            </div>
            <Fairies scale={layout.fairyScale} centerOf={fairyCenter} sender={newest?.fairy ?? null} />
        </div>
    );
};
