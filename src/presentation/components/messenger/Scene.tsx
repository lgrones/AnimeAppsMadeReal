import { type CSSProperties, use, useMemo, useState } from 'react';
import { Arc } from '@domain/arc';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Scene as SceneModel } from '@domain/scene';
import { Fairies } from './Fairies';
import { Hub } from './Hub';
import { LightBeams } from './LightBeams';
import { fontReady, measureText } from './measureText';
import { MessageArc } from './MessageArc';
import styles from './Scene.module.css';
import { SpeechBubble } from './SpeechBubble';
import type { Size } from './useElementSize';
import { useProgress } from './useProgress';
import { useScroll } from './useScroll';

interface Props {
    size: Size;
    messages: Message[];
    selected: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    onSelectMessage: (message: Message) => void;
    onOpenHistory: () => void;
    onReachOldest: () => void;
}

const SWEEP_MS = 600;

export const Scene = ({ size, messages, selected, onSelectFairy, onSelectMessage, onOpenHistory, onReachOldest }: Props) => {
    use(fontReady);

    const layout = SceneModel.layout(size.width, size.height);
    const { height, hubRadius, maxRadius } = layout;
    const arcs = useMemo(() => messages.map(message => Arc.create(message, measureText)), [messages]);
    const maxScroll = Arc.maxScroll(arcs, hubRadius, maxRadius);
    const { scroll, handlers } = useScroll(maxScroll, SceneModel.WIDTH / size.width);

    const newest = arcs.at(-1)?.message ?? null;

    // `push` is how far the older arcs move to make room. A message counts as arriving
    // only if there was one before it, so opening the page doesn't replay the last message.
    const [arrival, setArrival] = useState<{ id: string | null; push: number; isNew: boolean }>({ id: null, push: 0, isNew: false });

    if (newest && newest.id !== arrival.id) {
        const isNew = arrival.id !== null && messages.some(message => message.id === arrival.id);

        setArrival({ id: newest.id, isNew, push: isNew && arrival.id ? Arc.pushSince(arrival.id, arcs, hubRadius, maxRadius) : 0 });
    }

    const remaining = 1 - useProgress(newest?.id ?? null, SWEEP_MS);

    const placed = Arc.stack(arcs, hubRadius, maxRadius, scroll).map(arc =>
        arc.message.id === newest?.id ? arc : { ...arc, outerRadius: arc.outerRadius + arrival.push * remaining },
    );

    const newestArc = placed.at(-1);
    const lineStart = newestArc && Arc.sweep(Arc.capCenter(newestArc), remaining);
    const lineEnd = newest && SceneModel.fairyCenter(newest.fairy, layout);

    const loadOlderWhenNear = () => {
        if (scroll > maxScroll - 200) onReachOldest();
    };

    return (
        <div className={styles['scene']} style={{ '--unit': `${size.width / SceneModel.WIDTH}px` } as CSSProperties}>
            <LightBeams />
            <svg
                viewBox={`0 0 ${SceneModel.WIDTH} ${height}`}
                className={styles['arcs']}
                {...handlers}
                onWheel={event => {
                    handlers.onWheel(event);
                    loadOlderWhenNear();
                }}
                onPointerUp={loadOlderWhenNear}
            >
                <defs>
                    {Fairy.ALL.map(fairy => {
                        const [from, to] = Fairy.look(fairy).arc;
                        const stops = [<stop key="from" offset="0" stopColor={from} />, <stop key="to" offset="1" stopColor={to} />];

                        return [
                            <linearGradient key="arc" id={`arc-${fairy}`} gradientUnits="userSpaceOnUse" x1="0" x2="330">{stops}</linearGradient>,
                            <linearGradient key="cap" id={`cap-${fairy}`}>{stops}</linearGradient>,
                        ];
                    })}
                    <clipPath id="arc-limit"><circle r={maxRadius} /></clipPath>
                </defs>

                {scroll === 0 && lineStart && lineEnd && (
                    <line className={styles['thread']} x1={lineStart.x} y1={lineStart.y} x2={lineEnd.x} y2={lineEnd.y} />
                )}
                {newestArc && <circle className={styles['shadow']} r={Math.min(maxRadius, newestArc.outerRadius)} cx="4" cy="4" opacity={1 - remaining} />}
                <g clipPath="url(#arc-limit)">
                    {placed
                        .filter(arc => Arc.isVisible(arc, hubRadius, maxRadius))
                        .map(arc => (
                            <MessageArc key={arc.message.id} arc={arc} remaining={arc.message.id === newest?.id || !arrival.isNew ? remaining : 0} onSelect={onSelectMessage} />
                        ))}
                </g>
                <Hub radius={hubRadius} onOpenHistory={onOpenHistory} />
            </svg>
            <Fairies
                layout={layout}
                selected={selected}
                sender={newest && arrival.isNew ? { fairy: newest.fairy, messageId: newest.id } : null}
                onSelect={onSelectFairy}
            />
            {newest && arrival.isNew && scroll === 0 && <SpeechBubble key={newest.id} message={newest} layout={layout} />}
        </div>
    );
};
