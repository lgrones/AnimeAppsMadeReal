import { type CSSProperties, use, useMemo } from 'react';
import { Arc, type MovingArc, type TextLayout } from '@domain/arc';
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
import { ToNewest } from './ToNewest';
import { useFormation } from './useFormation';
import type { Size } from './useElementSize';
import { usePlayback } from './usePlayback';
import { useScroll } from './useScroll';

interface Props {
    size: Size;
    messages: Message[];
    /** The last message in sight while scrolled back, null at the newest one. */
    endId: string | null;
    onScrollTo: (endId: string | null) => void;
    onSelectMessage: (message: Message) => void;
    onOpenHistory: () => void;
    onReachOldest: () => void;
}

/** With this many messages left to scroll back to, older ones are loaded. */
const LOAD_AHEAD = 20;

const arcCache = new Map<string, Arc>();

/** Breaking text into lines is slow, so it happens only once per message and text size. */
const arcOf = (message: Message, text: TextLayout): Arc => {
    const key = `${message.id} ${text.scale} ${text.maxRadius}`;
    const arc = arcCache.get(key) ?? Arc.create(message, text, measureText);

    arcCache.set(key, arc);

    return arc;
};

export const Scene = ({ size, messages, endId, onScrollTo, onSelectMessage, onOpenHistory, onReachOldest }: Props) => {
    use(fontReady);

    const layout = useMemo(() => SceneModel.layout(size.width, size.height), [size.width, size.height]);
    const { height, hubRadius, maxRadius, text } = layout;
    const { from, to, isScrolling, number, progress, seen } = usePlayback(messages, endId);

    const arcs = useMemo(() => {
        const arcsOf = (list: Message[]) => list.map(message => arcOf(message, text));

        return Arc.transition(arcsOf(from), arcsOf(to), hubRadius, maxRadius, isScrolling);
    }, [from, to, isScrolling, text, hubRadius, maxRadius]);

    const visible = progress < 1 ? arcs : arcs.filter(arc => !arc.isLeaving);

    const layerOf = (moving: MovingArc) => {
        const { turn, scale, opacity } = Arc.poseAt(moving, progress);
        const scaling = scale !== 1 ? `scale(${scale})` : undefined;

        return { transform: turn > 0 ? `rotate(${-90 * turn}deg)` : scaling, opacity, isOverflowing: moving.start.scale < 1 };
    };

    const last = to.at(-1);
    const lastArc = visible.find(({ arc }) => arc.message.id === last?.id);
    const lineStart = lastArc && Arc.move(Arc.capCenter(lastArc.arc), Arc.poseAt(lastArc, progress));

    // The previous last message counts too, until the new one covers it.
    const isOutermost = ({ arc }: MovingArc) => arc.message.id === last?.id || arc.message.id === from.at(-1)?.id;

    const { before, after } = useFormation(last?.fairy ?? null, number);
    const fairyCenter = (fairy: Fairy) => SceneModel.fairyCenter(fairy, before, after, progress, layout);

    const scrollHandlers = useScroll(count => {
        const current = endId === null ? messages.length - 1 : messages.findLastIndex(message => message.id <= endId);
        const isFilled = (end: number) => Arc.totalThickness(messages.slice(0, end + 1).map(message => arcOf(message, text))) > maxRadius - hubRadius;

        let end = Math.min(messages.length - 1, current - Math.min(count, 0));

        // Back until the oldest message is in sight.
        for (let step = 0; step < count && isFilled(end); step += 1) end -= 1;

        onScrollTo(end === messages.length - 1 ? null : (messages[end]?.id ?? null));

        if (end < LOAD_AHEAD) onReachOldest();
    });

    const unseen = endId === null ? 0 : messages.filter(message => message.id > endId && !seen.has(message.id)).length;

    return (
        <div className={styles['scene']} style={{ '--unit': `${size.width / SceneModel.WIDTH}px` } as CSSProperties}>
            <Contrails layout={layout} />
            <div
                className={styles['arcs']}
                {...scrollHandlers}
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
                {last && lineStart && (
                    <Thread key={last.fairy} height={height} from={lineStart} to={fairyCenter(last.fairy)} fairy={last.fairy} />
                )}
                <div className={styles['shadow']}>
                    {visible.filter(isOutermost).map(moving => (
                        <Layer key={moving.arc.message.id} height={height} {...layerOf(moving)}>
                            <path d={Arc.bandPath(moving.arc)} strokeWidth={moving.arc.thickness} strokeLinecap="round" />
                        </Layer>
                    ))}
                </div>
                {visible.map(moving => (
                    <Layer key={moving.arc.message.id} height={height} {...layerOf(moving)}>
                        <MessageArc arc={moving.arc} isOutermost={isOutermost(moving)} onSelect={onSelectMessage} />
                    </Layer>
                ))}
                <Layer height={height}>
                    <Hub radius={hubRadius} onOpenHistory={onOpenHistory} />
                </Layer>
            </div>
            <Fairies scale={layout.fairyScale} centerOf={fairyCenter} sender={last?.fairy ?? null} />
            {endId !== null && <ToNewest unseen={unseen} onClick={() => onScrollTo(null)} />}
        </div>
    );
};
