import { ArcText, type Measure } from './arcText';
import { Message } from './message';

/**
 * Messages are quarter rings around the top left corner (0, 0). Angles are measured from the
 * vertical: 0 is straight down at the left edge, 90 degrees is the top edge on the right.
 */
const QUARTER = Math.PI / 2;
const TEXT_WIDTH = 280;
const TEXT_SIZE = 12;
const LINE_HEIGHT = 14;
const PADDING = 5;
const LEFT_MARGIN = 2;

export interface Arc {
    message: Message;
    lines: string[];
    thickness: number;
}

export interface PlacedArc extends Arc {
    outerRadius: number;
}

export interface Point {
    x: number;
    y: number;
}

const create = (message: Message, measure: Measure): Arc => {
    const lines = ArcText.wrapEvenly(message.text, TEXT_WIDTH, measure);

    return { message, lines, thickness: lines.length * LINE_HEIGHT + 2 * PADDING };
};

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * Stacks arcs (oldest first) from the hub outwards. Once the space is used up the newest one stays
 * at maxRadius and older ones slide under the hub. Scrolling moves everything outwards.
 */
const stack = (arcs: Arc[], hubRadius: number, maxRadius: number, scroll: number): PlacedArc[] => {
    let outerRadius = Math.min(maxRadius, hubRadius + sum(arcs.map(arc => arc.thickness))) + scroll;

    return arcs
        .toReversed()
        .map(arc => {
            const placed = { ...arc, outerRadius };

            outerRadius -= arc.thickness;

            return placed;
        })
        .toReversed();
};

const maxScroll = (arcs: Arc[], hubRadius: number, maxRadius: number): number =>
    Math.max(0, sum(arcs.map(arc => arc.thickness)) - (maxRadius - hubRadius));

/** How far every other arc has to travel inwards when the arc of the message `arrivingId` joins the stack. */
const shifts = (arrivingId: string, arcs: Arc[], hubRadius: number, maxRadius: number): Map<string, number> => {
    const before = stack(arcs.filter(arc => arc.message.id !== arrivingId), hubRadius, maxRadius, 0);
    const after = new Map(stack(arcs, hubRadius, maxRadius, 0).map(arc => [arc.message.id, arc.outerRadius]));

    return new Map(before.map(({ message, outerRadius }) => [message.id, outerRadius - (after.get(message.id) ?? outerRadius)]));
};

const isVisible = ({ outerRadius, thickness }: PlacedArc, hubRadius: number, maxRadius: number): boolean =>
    outerRadius > hubRadius && outerRadius - thickness < maxRadius;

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

/**
 * Every line of text gets its own ring to sit on, because browsers disagree about shifting lines on a
 * shared path. All lines start at the same angle, so together they form a straight, tilted edge.
 */
const linePath = (arc: PlacedArc, line: number): string =>
    pathFrom(angleAt(arc, arc.thickness + 6), arc.outerRadius - arc.thickness + PADDING + (line + 0.8) * LINE_HEIGHT);

/** Where a point is while its arc still has `remaining` (1 to 0) of its quarter turn to go. */
const sweep = ({ x, y }: Point, remaining: number): Point => {
    const angle = QUARTER * remaining;

    return { x: x * Math.cos(angle) + y * Math.sin(angle), y: y * Math.cos(angle) - x * Math.sin(angle) };
};

export const Arc = {
    TEXT_SIZE, create, stack, maxScroll, shifts, isVisible, capX, capCenter, middleRadius, bandPath, linePath, sweep,
};
