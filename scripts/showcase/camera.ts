import { Scene } from '@domain/scene';
import { type Camera, CAMERA_DEPTH } from './shots';

/** The CSS transformation that looks at the phone the way the camera does in the anime. */
export const matrixOf = ({ topLeft, topRight, bottomLeft, bottomRight }: Camera, hubRadius: number, unit: number): string => {
    const [x0, y0] = topLeft;
    const [x1, y1] = topRight;
    const [x2, y2] = bottomRight;
    const [x3, y3] = bottomLeft;

    // The usual way to map the unit square onto four points, see "projective mapping" by Heckbert.
    const [dx1, dy1, dx2, dy2] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
    const [sumX, sumY] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
    const area = dx1 * dy2 - dx2 * dy1;

    const g = (sumX * dy2 - dx2 * sumY) / area;
    const h = (dx1 * sumY - sumX * dy1) / area;
    const [a, b] = [x1 - x0 + g * x1, x3 - x0 + h * x3];
    const [d, e] = [y1 - y0 + g * y1, y3 - y0 + h * y3];

    const square = new DOMMatrix([a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, x0, y0, 0, 1]);

    return square
        .scale(1 / (Scene.WIDTH * unit), 1 / (CAMERA_DEPTH * unit))
        .translate(0, -hubRadius * unit)
        .toString();
};
