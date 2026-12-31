import { Refusal } from '../domain/refusal.js';
import { Text } from '../domain/text.js';

/** An id from the browser that is safe in a database path: a "/" would reach other entries. */
export const requireId = (value: unknown): string => {
    if (typeof value !== 'string' || !/^[\w-]{1,128}$/.test(value)) throw new Refusal('bad-request');

    return value;
};

const requireString = (value: unknown): string => {
    if (typeof value !== 'string') throw new Refusal('bad-request');

    // Bounds the work for huge inputs. The real limits are in Text.
    if (value.length > 2_000) throw new Refusal('too-long');

    return value;
};

export const requireText = (value: unknown): string => Text.clean(requireString(value));

/** For text that may have several lines. */
export const requireLines = (value: unknown): string => Text.cleanLines(requireString(value));
