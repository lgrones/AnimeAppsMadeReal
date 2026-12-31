import { ArcText, type Measure } from './arcText';
import { Message } from './message';

/**
 * Messages are quarter rings around the top left corner (0, 0). Angles are measured from the
 * vertical: 0 is straight down at the left edge, 90 degrees is the top edge on the right.
 */
const QUARTER = Math.PI / 2;
const TEXT_WIDTH = 225;
const TEXT_SIZE = 15;
const LINE_HEIGHT = 17;
const BYLINE_SIZE = 10;
const PADDING = 6;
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
    const lines = ArcText.wrap(message.text, TEXT_WIDTH, measure);

    return { message, lines, thickness: BYLINE_SIZE + lines.length * LINE_HEIGHT + 2 * PADDING };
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

/** How far the older arcs have to travel inwards to make room for the ones that came after `previousId`. */
const pushSince = (previousId: string, arcs: Arc[], hubRadius: number, maxRadius: number): number => {
    const index = arcs.findIndex(arc => arc.message.id === previousId);
    if (index < 0) return 0;

    const before = stack(arcs.slice(0, index + 1), hubRadius, maxRadius, 0).at(-1);
    const after = stack(arcs, hubRadius, maxRadius, 0)[index];

    return before && after ? before.outerRadius - after.outerRadius : 0;
};

const isVisible = ({ outerRadius, thickness }: PlacedArc, hubRadius: number, maxRadius: number): boolean =>
    outerRadius > hubRadius && outerRadius - thickness < maxRadius;

const pointAt = (radius: number, angle: number): Point => ({ x: radius * Math.sin(angle), y: radius * Math.cos(angle) });

/** Path along a ring, from `startX` near the left edge up to the top edge. */
const pathFrom = (startX: number, radius: number): string => {
    const start = pointAt(radius, Math.asin(Math.min(1, startX / radius)));

    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 0 ${radius} 0`;
};

const middleRadius = ({ outerRadius, thickness }: PlacedArc): number => outerRadius - thickness / 2;

/** The round start of the arc. The line to the fairy ends here. */
const capX = ({ thickness }: PlacedArc): number => thickness / 2 + LEFT_MARGIN;

const capCenter = (arc: PlacedArc): Point => pointAt(middleRadius(arc), Math.asin(capX(arc) / middleRadius(arc)));

const bandPath = (arc: PlacedArc): string => pathFrom(capX(arc), middleRadius(arc));

/** Every line of text gets its own ring to sit on. Browsers disagree about shifting lines on a shared path. */
const bylinePath = (arc: PlacedArc): string =>
    pathFrom(arc.thickness + 8, arc.outerRadius - arc.thickness + PADDING + BYLINE_SIZE * 0.85);

const linePath = (arc: PlacedArc, line: number): string =>
    pathFrom(arc.thickness + 8, arc.outerRadius - arc.thickness + PADDING + BYLINE_SIZE + (line + 0.8) * LINE_HEIGHT);

/** Where a point is while its arc still has `remaining` (1 to 0) of its quarter turn to go. */
const sweep = ({ x, y }: Point, remaining: number): Point => {
    const angle = QUARTER * remaining;

    return { x: x * Math.cos(angle) + y * Math.sin(angle), y: y * Math.cos(angle) - x * Math.sin(angle) };
};

export const Arc = {
    TEXT_SIZE, BYLINE_SIZE, create, stack, maxScroll, pushSince, isVisible, capX, capCenter, middleRadius, bandPath, bylinePath, linePath, sweep,
};
