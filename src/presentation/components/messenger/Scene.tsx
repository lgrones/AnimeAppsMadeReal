import { type CSSProperties, use, useMemo, useState } from 'react';
import { Arc, type TextLayout } from '@domain/arc';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Playback } from '@domain/playback';
import { Scene as SceneModel } from '@domain/scene';
import { type Position, Scroll, type Track } from '@domain/scroll';
import { useLive } from '@presentation/useLive';
import { Chat } from '@services/firebase';
import { Contrails } from './Contrails';
import { Fairies } from './Fairies';
import { Hub } from './Hub';
import { Layer } from './Layer';
import { fontReady, measureText } from './measureText';
import { MessageArc } from './MessageArc';
import styles from './Scene.module.css';
import { Thread } from './Thread';
import { ToNewest } from './ToNewest';
import { useArrivalSound } from './useArrivalSound';
import { useFormation } from './useFormation';
import type { Size } from './useElementSize';
import { usePlayback } from './usePlayback';
import { useScroll } from './useScroll';

interface Props {
    size: Size;
    messages: Message[];
    /** null for those who only read. */
    ownUid: string | null;
    /** Whether these are all there are right now, and not only those from the last visit. */
    isCurrent: boolean;
    /** The last message in sight while scrolled back, null at the newest one. */
    endId: string | null;
    onScrollTo: (endId: string | null) => void;
    onSelectMessage: (message: Message) => void;
    onOpenHistory: () => void;
    onReachOldest: () => void;
    /** Missing for those who can't write. */
    onSelectFairy?: (fairy: Fairy) => void;
}

/** With this many messages left to scroll back to, older ones are loaded. */
const LOAD_AHEAD = 20;

/** The line to the previous fairy is gone after this share of an arrival. */
const LINE_FADE = 0.7;

const arcCache = new Map<string, Arc>();

/** Breaking text into lines is slow, so it happens only once per text and size. */
const arcOf = (message: Message, text: TextLayout, admins: ReadonlySet<string>): Arc => {
    const mark = admins.has(message.uid) ? 'Admin' : '';
    const key = `${message.id} ${text.scale} ${text.maxRadius} ${text.hubRadius} ${mark} ${message.name} ${message.text}`;
    const arc = arcCache.get(key) ?? Arc.create(message, text, measureText, mark);

    arcCache.set(key, arc);

    return arc;
};

export const Scene = ({ size, messages, ownUid, isCurrent, endId, onScrollTo, onSelectMessage, onOpenHistory, onReachOldest, onSelectFairy }: Props) => {
    use(fontReady);

    const admins = useLive(Chat.admins);

    const layout = useMemo(() => SceneModel.layout(size.width, size.fullHeight, size.textZoom), [size.width, size.fullHeight, size.textZoom]);
    const { hubRadius, maxRadius, text, unitsPerPixel } = layout;

    /** Only while someone scrolls by hand. */
    const [position, setPosition] = useState<Position | null>(null);
    const playback = usePlayback(messages, isCurrent, endId, position !== null);
    const { seen } = playback;

    useArrivalSound(playback.step, playback.number, ownUid);

    const visibleHeight = size.height * unitsPerPixel;
    const isCovered = size.height < size.fullHeight;
    // Above the keyboard there is less space, so scrolling goes on until the oldest message is in sight there.
    const space = Math.min(maxRadius - hubRadius, isCovered ? visibleHeight - SceneModel.KEYBOARD_GAP : Infinity);
    const track: Track = { messages, thicknessOf: message => arcOf(message, text, admins).thickness, space };

    const heldId = position?.endId ?? null;
    const held = useMemo(() => (heldId === null ? null : Playback.stepBack(messages, heldId)), [messages, heldId]);
    const { from, to, isScrolling } = held ?? playback.step;
    const progress = position ? Scroll.shareOf(track, position) : playback.progress;

    const { arcs, start, end } = useMemo(() => {
        // What is on screen may have been edited since it arrived.
        const current = new Map(messages.map(message => [message.id, message]));
        const [before, after] = [from, to].map(list => list.map(message => arcOf(current.get(message.id) ?? message, text, admins))) as [Arc[], Arc[]];

        return {
            arcs: Arc.transition(before, after, hubRadius, maxRadius, isScrolling),
            start: Arc.outerRadiusOf(before, hubRadius, maxRadius),
            end: Arc.outerRadiusOf(after, hubRadius, maxRadius),
        };
    }, [from, to, messages, admins, isScrolling, text, hubRadius, maxRadius]);

    const lift = isCovered ? SceneModel.lift(start + (end - start) * progress, visibleHeight) : 0;

    // After scrolling by hand nothing moves any more but the fairies.
    const isSliding = isScrolling && from !== to;

    const visible = arcs
        .filter(moving => progress < 1 || !moving.isLeaving)
        .map(moving => ({ ...Arc.drawAt(moving, progress, isSliding), isOverflowing: !isSliding && moving.start.scale < 1 }))
        .filter(({ arc }) => !isSliding || Arc.isVisible(arc, hubRadius));

    const layerOf = ({ pose: { turn, scale, opacity }, isOverflowing }: (typeof visible)[number]) => {
        const scaling = scale !== 1 ? `scale(${scale})` : undefined;

        return { transform: turn > 0 ? `rotate(${-90 * turn}deg)` : scaling, opacity, isOverflowing };
    };

    // Halfway through, the line to the fairy moves on to the next message.
    const last = (held && progress < 0.5 ? from : to).at(-1);

    // A message that arrives sends out its line on the way, while the one before it fades.
    const arrival = held ? null : Playback.arrivalOf(playback.step);
    const isLineGrowing = progress < 1 && arrival !== null && arrival.id === last?.id;

    const lines = [
        { message: isLineGrowing ? from.at(-1) : undefined, reach: 1, opacity: Math.max(0, 1 - progress / LINE_FADE) },
        { message: last, reach: isLineGrowing ? progress : 1, opacity: 1 },
    ].flatMap(({ message, reach, opacity }) => {
        const drawn = visible.find(({ arc }) => arc.message.id === message?.id);

        return message && drawn ? [{ message, reach, opacity, start: Arc.move(Arc.capCenter(drawn.arc), drawn.pose) }] : [];
    });

    // The previous last message counts too, until the new one covers it.
    const isOutermost = ({ arc }: { arc: Arc }) => arc.message.id === to.at(-1)?.id || arc.message.id === from.at(-1)?.id;

    // The fairies swap places once the chat stands still. Otherwise they would run around while scrolling.
    const { before, after } = useFormation(playback.step.to.at(-1)?.fairy ?? null, playback.number, playback.step.duration === 0);
    const fairyCenter = (fairy: Fairy) => SceneModel.fairyCenter(fairy, before, after, playback.progress, layout);

    const loadAhead = (id: string) => {
        if (Scroll.indexOf(track, id) < LOAD_AHEAD) onReachOldest();
    };

    /** Whoever is back at the newest message they know gets new ones as they arrive. */
    const isAtEnd = (id: string) => messages.every(message => message.id <= id || !seen.has(message.id));

    const { handlers, stop } = useScroll({
        track,
        unitsPerPixel,
        restingId: playback.step.to.at(-1)?.id ?? null,
        onMove: moved => {
            setPosition(moved);

            if (moved.endId !== heldId) loadAhead(moved.endId);
        },
        onStop: id => {
            setPosition(null);
            playback.restAt(id);
            onScrollTo(isAtEnd(id) ? null : id);
        },
    });

    const backToNewest = () => {
        stop();
        onScrollTo(null);
    };

    const unseen = endId === null ? 0 : messages.filter(message => message.id > endId && !seen.has(message.id)).length;

    return (
        <div className={styles['scene']} data-glide="window" style={{ '--unit': `${1 / unitsPerPixel}px` } as CSSProperties}>
            <div className={styles['stage']} data-glide="stage" style={{ height: size.fullHeight, translate: `0 calc(${-lift} * var(--unit))` }}>
                <Contrails layout={layout} />
                <div className={styles['arcs']} {...handlers}>
                    <Layer size={layout}>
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
                    {lines.map(({ message: { id, fairy }, start: lineStart, reach, opacity }) => (
                        <Thread key={id} size={layout} from={lineStart} to={fairyCenter(fairy)} fairy={fairy} reach={reach} opacity={opacity} />
                    ))}
                    <div className={styles['shadow']}>
                        {visible.filter(isOutermost).map(drawn => (
                            <Layer key={drawn.arc.message.id} size={layout} {...layerOf(drawn)}>
                                <path d={Arc.bandPath(drawn.arc)} strokeWidth={drawn.arc.thickness} strokeLinecap="round" />
                            </Layer>
                        ))}
                    </div>
                    {visible.map(drawn => (
                        <Layer key={drawn.arc.message.id} size={layout} {...layerOf(drawn)}>
                            <MessageArc arc={drawn.arc} isOutermost={isOutermost(drawn)} onSelect={onSelectMessage} />
                        </Layer>
                    ))}
                    <Layer size={layout} isOverflowing>
                        <Hub radius={hubRadius} onOpenHistory={onOpenHistory} />
                    </Layer>
                    <Fairies scale={layout.fairyScale} centerOf={fairyCenter} sender={last?.fairy ?? null} onSelect={onSelectFairy} />
                </div>
            </div>
            {(position ? !isAtEnd(position.endId) : endId !== null) && <ToNewest unseen={unseen} onClick={backToNewest} />}
        </div>
    );
};
