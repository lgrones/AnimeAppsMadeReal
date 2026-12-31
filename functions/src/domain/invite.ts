import { randomInt } from 'node:crypto';

// Without characters that look alike, because people also type codes. Keep in sync with src/domain/invite.ts of the website.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const LENGTH = 8;

/** Too many possibilities to find somebody's code by guessing. */
const createCode = (): string => Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const isCode = (value: unknown): value is string => typeof value === 'string' && new RegExp(`^[${ALPHABET}]{${LENGTH}}$`).test(value);

export const Invite = { createCode, isCode };
