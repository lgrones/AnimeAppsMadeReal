// Keep in sync with functions/src/domain/invite.ts.
const CODE = /^[2-9A-HJ-NP-Z]{8}$/;
const KEY = 'invite';

/** Finds the code in what somebody typed or pasted: the code itself, or the whole link. */
const parse = (text: string): string | null => {
    const code = (text.split(`#${KEY}=`).at(-1) ?? '').replace(/[\s-]/g, '').toUpperCase();

    return CODE.test(code) ? code : null;
};

const fromHash = (hash: string): string | null => (hash.startsWith(`#${KEY}=`) ? parse(hash) : null);

/** Behind a "#", so that browsers don't send the code along when they load the page. */
const link = (origin: string, code: string): string => `${origin}/#${KEY}=${code}`;

/** Easier to read out loud. */
const format = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

export const Invite = { parse, fromHash, link, format };
