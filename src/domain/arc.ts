import { ArcText, type Measure } from './arcText';
import { Message } from './message';

/**
 * Messages are quarter rings around the top left corner (0, 0). Angles are measured from the
 * vertical: 0 is straight down at the left edge, 90 degrees is the top edge on the right.
 */
const QUARTER = Math.PI / 2;
const TEXT_SIZE = 12;
const LINE_HEIGHT = 14;
const PADDING = 5;
const LEFT_MARGIN = 2;
/** Longer messages end with an ellipsis. A tap shows them in full. */
const MAX_LINES = 6;
const SMALLEST_SCALE = 0.8;
/** The author's name follows the last line, after a wide space. */
const NAME_GAP = '\u2003';
/** Shares of the longest line to try, until a message fits next to the hub. */
const NARROWER = [1, 0.9, 0.8, 0.7, 0.6];

/** How text is set on the arcs. Everything around it grows with `scale`. */
export interface TextLayout {
    scale: number;
    /** The longest line, in scene units. */
    maxWidth: number;
    /** Where the newest message ends up. */
    maxRadius: number;
    /** Where the oldest message starts, with the least space for its lines. */
    hubRadius: number;
}

export interface Arc {
    message: Message;
    lines: string[];
    /** Whether there is more text than these lines. */
    isCut: boolean;
    /** What stands behind the name as a badge. Mostly nothing. */
    mark: string;
    scale: number;
    thickness: number;
}

export interface PlacedArc extends Arc {
    outerRadius: number;
}

/** How an arc is drawn, compared to standing still in its place. */
export interface Pose {
    /** Share of a quarter turn towards the top edge. */
    turn: number;
    /** Growing and shrinking moves an arc between the others. */
    scale: number;
    opacity: number;
}

/** An arc during a step from one state of the chat to the next. */
export interface MovingArc {
    arc: PlacedArc;
    start: Pose;
    end: Pose;
    /** Once the step is over, the arc is no longer in sight. */
    isLeaving: boolean;
}

export interface Point {
    x: number;
    y: number;
}

/** Ends with an ellipsis, in place of a comma or period. */
const withEllipsis = (line: string): string => `${line.replace(/[\s.,;:…、。]+$/u, '')}…`;

const wrapped = (message: Message, mark: string, scale: number, width: number, measure: Measure, maxLines = MAX_LINES): Arc => {
    const all = ArcText.wrapEvenly(message.text, width / scale, measure);
    const isCut = all.length > maxLines;
    const lines = isCut ? [...all.slice(0, maxLines - 1), withEllipsis(all[maxLines - 1] ?? '')] : all;

    return { message, lines, isCut, mark, scale, thickness: (lines.length * LINE_HEIGHT + 2 * PADDING) * scale };
};

/** Whether no line reaches the top edge. */
const fits = (arc: PlacedArc, measure: Measure, name = ''): boolean =>
    arc.lines.every((line, index) => {
        const end = index === arc.lines.length - 1 ? name : '';

        return measure(line + end) * arc.scale <= lineSpace(arc, index);
    });

/**
 * In a short chat, messages stay close to the hub, where lines have less space. Shorter lines are worth one more
 * of them, but not two. The name should fit as well, if possible.
 */
const fitNextToHub = (widest: Arc, text: TextLayout, measure: Measure): Arc | undefined => {
    const { message, mark, scale, lines, isCut } = widest;

    const candidates = NARROWER
        .map(share => wrapped(message, mark, scale, text.maxWidth * share, measure, isCut ? MAX_LINES : MAX_LINES + 1))
        // Nothing gets cut only because it stands next to the hub.
        .filter(arc => arc.isCut === isCut && arc.lines.length <= lines.length + 1);

    const fitting = (name: string) =>
        candidates.find(arc => fits({ ...arc, outerRadius: text.hubRadius + arc.thickness }, measure, name));

    return fitting(NAME_GAP + message.name + mark) ?? fitting('');
};

/** Very long messages get smaller text on small screens, so that they fit when they are the newest one. */
const create = (message: Message, text: TextLayout, measure: Measure, mark = ''): Arc => {
    const { scale, maxWidth, maxRadius } = text;
    const widest = wrapped(message, mark, scale, maxWidth, measure);
    const arc = fitNextToHub(widest, text, measure) ?? widest;

    if (fits({ ...arc, outerRadius: maxRadius }, measure) || scale <= SMALLEST_SCALE) return arc;

    return create(message, { ...text, scale: Math.max(SMALLEST_SCALE, scale - 0.1) }, measure, mark);
};

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * Stacks arcs (oldest first) from the hub outwards. Once the space is used up the newest one stays
 * at maxRadius and older ones slide under the hub.
 */
const stack = (arcs: Arc[], hubRadius: number, maxRadius: number): PlacedArc[] => {
    let outerRadius = outerRadiusOf(arcs, hubRadius, maxRadius);

    return arcs
        .toReversed()
        .map(arc => {
            const placed = { ...arc, outerRadius };

            outerRadius -= arc.thickness;

            return placed;
        })
        .toReversed();
};

const totalThickness = (arcs: Arc[]): number => sum(arcs.map(arc => arc.thickness));

/** How far out the newest arc reaches. */
const outerRadiusOf = (arcs: Arc[], hubRadius: number, maxRadius: number): number => Math.min(maxRadius, hubRadius + totalThickness(arcs));

const isVisible = ({ outerRadius }: PlacedArc, hubRadius: number): boolean => outerRadius > hubRadius;

const pointAt = (radius: number, angle: number): Point => ({ x: radius * Math.sin(angle), y: radius * Math.cos(angle) });

/** Path along a ring, from `angle` up to the top edge. */
const pathFrom = (angle: number, radius: number): string => {
    const start = pointAt(radius, angle);

    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 0 ${radius} 0`;
};

const middleRadius = ({ outerRadius, thickness }: PlacedArc): number => outerRadius - thickness / 2;

/** The round start of the arc. The line to the fairy ends here. */
const capX = ({ thickness }: PlacedArc): number => thickness / 2 + LEFT_MARGIN;

/** The angle at which the middle of the arc is `x` away from the left edge. */
const angleAt = (arc: PlacedArc, x: number): number => Math.asin(Math.min(1, x / middleRadius(arc)));

const capCenter = (arc: PlacedArc): Point => pointAt(middleRadius(arc), angleAt(arc, capX(arc)));

const bandPath = (arc: PlacedArc): string => pathFrom(angleAt(arc, capX(arc)), middleRadius(arc));

const textAngle = (arc: PlacedArc): number => angleAt(arc, arc.thickness + 6);

const lineRadius = (arc: PlacedArc, line: number): number =>
    arc.outerRadius - arc.thickness + (PADDING + (line + 0.8) * LINE_HEIGHT) * arc.scale;

/** How long a line can be before it reaches the top edge. */
const lineSpace = (arc: PlacedArc, line: number): number => (QUARTER - textAngle(arc)) * lineRadius(arc, line);

/**
 * Every line of text gets its own ring to sit on, because browsers disagree about shifting lines on a
 * shared path. All lines start at the same angle, so together they form a straight, tilted edge.
 */
const linePath = (arc: PlacedArc, line: number): string =>
    pathFrom(textAngle(arc), lineRadius(arc, line));

/** Where a line of this length begins and ends on its ring. */
const lineEnds = (arc: PlacedArc, line: number, length: number): { start: Point; end: Point } => {
    const radius = lineRadius(arc, line);
    const angle = textAngle(arc);

    return { start: pointAt(radius, angle), end: pointAt(radius, Math.min(QUARTER, angle + length / radius)) };
};

/** A stroke behind a part of a line, through the middle of letters of this size. null if that part is beyond the top edge. */
const platePath = (arc: PlacedArc, line: number, { from, to, size }: { from: number; to: number; size: number }): string | null => {
    const angleOf = (length: number) => textAngle(arc) + length / lineRadius(arc, line);
    if (angleOf(to) > QUARTER) return null;

    const radius = lineRadius(arc, line) - 0.35 * size;
    const [start, end] = [pointAt(radius, angleOf(from)), pointAt(radius, angleOf(to))];

    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 0 ${end.x} ${end.y}`;
};

/** The outer edge, right of the round start. */
const edgePath = (arc: PlacedArc): string => pathFrom(textAngle(arc), arc.outerRadius);

const IN_PLACE: Pose = { turn: 0, scale: 1, opacity: 1 };

/** The pose in which an arc appears `distance` further out than it stands. */
const shifted = (arc: PlacedArc, distance: number): Pose => ({ ...IN_PLACE, scale: Math.max(0, 1 + distance / middleRadius(arc)) });

/**
 * How every visible arc moves when the chat changes from one list of arcs to another. Arcs that come or go
 * sweep over the top edge. While scrolling they slide on with the others and fade instead, so that old
 * messages don't look like new ones.
 */
const transition = (from: Arc[], to: Arc[], hubRadius: number, maxRadius: number, isScrolling: boolean): MovingArc[] => {
    const before = new Map(stack(from, hubRadius, maxRadius).map(arc => [arc.message.id, arc]));
    const after = new Map(stack(to, hubRadius, maxRadius).map(arc => [arc.message.id, arc]));
    const ids = [...new Set([...before.keys(), ...after.keys()])].toSorted();

    /** How far the last arc that stays moves outwards. */
    const lastStaying = before.get(ids.findLast(id => before.has(id) && after.has(id)) ?? '');
    const slide = lastStaying ? (after.get(lastStaying.message.id)?.outerRadius ?? 0) - lastStaying.outerRadius : 0;

    const outside = (arc: PlacedArc, distance: number): Pose =>
        isScrolling ? { ...shifted(arc, distance), opacity: 0 } : { ...IN_PLACE, turn: 1 };

    const move = (id: string): MovingArc | null => {
        const start = before.get(id);
        const end = after.get(id);

        if (end && isVisible(end, hubRadius)) {
            const pose = start ? shifted(end, start.outerRadius - end.outerRadius) : outside(end, -slide);

            return { arc: end, start: pose, end: IN_PLACE, isLeaving: false };
        }

        if (start && isVisible(start, hubRadius)) {
            const pose = end ? shifted(start, end.outerRadius - start.outerRadius) : outside(start, slide);

            return { arc: start, start: IN_PLACE, end: pose, isLeaving: true };
        }

        return null;
    };

    return ids.map(move).filter(arc => arc !== null);
};

const poseAt = ({ start, end }: MovingArc, progress: number): Pose => {
    const between = (a: number, b: number) => a + (b - a) * progress;

    return { turn: between(start.turn, end.turn), scale: between(start.scale, end.scale), opacity: between(start.opacity, end.opacity) };
};

/**
 * An arc in the middle of a step, as it has to be drawn. Growing and shrinking also changes thickness and text,
 * which is too quick to notice when a message arrives. While scrolling everything keeps its size and stays
 * together, so there the arc is laid out anew at the radius it has reached.
 */
const drawAt = (moving: MovingArc, progress: number, isScrolling: boolean): { arc: PlacedArc; pose: Pose } => {
    const { arc } = moving;
    const pose = poseAt(moving, progress);
    if (!isScrolling) return { arc, pose };

    return { arc: { ...arc, outerRadius: arc.outerRadius + (pose.scale - 1) * middleRadius(arc) }, pose: { ...pose, scale: 1 } };
};

/** Where a point of an arc is in a certain pose. */
const move = ({ x, y }: Point, { turn, scale }: Pose): Point => {
    const angle = QUARTER * turn;

    return { x: (x * Math.cos(angle) + y * Math.sin(angle)) * scale, y: (y * Math.cos(angle) - x * Math.sin(angle)) * scale };
};

export const Arc = {
    TEXT_SIZE, NAME_GAP, create, stack, outerRadiusOf, isVisible, transition, poseAt, drawAt, move, capCenter, bandPath, edgePath, linePath, lineEnds, platePath, lineSpace,
};
