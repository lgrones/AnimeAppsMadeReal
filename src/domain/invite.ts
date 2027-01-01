// Keep in sync with functions/src/domain/invite.ts.
const LENGTH = 8;

const CODE = /^[2-9A-HJ-NP-Z]{8}$/;

const KEY = 'invite';

/** What somebody sees of an invitation before they accept it. */
export interface Invitation {
    name: string;
    isOwn: boolean;
    isFromAdmin: boolean;
}

/** What counts of a code that is still being typed. Japanese keyboards also write wide letters. */
const clean = (text: string): string => text.normalize('NFKC').toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '').slice(0, LENGTH);

/** Finds the code in what somebody typed or pasted: the code itself, or the whole link. */
const parse = (text: string): string | null => {
    const code = (text.split(`#${KEY}=`).at(-1) ?? '').normalize('NFKC').replace(/[\s-]/g, '').toUpperCase();

    return CODE.test(code) ? code : null;
};

const fromHash = (hash: string): string | null => (hash.startsWith(`#${KEY}=`) ? parse(hash) : null);

/** Behind a "#", so that browsers don't send the code along when they load the page. */
const link = (origin: string, code: string): string => `${origin}/#${KEY}=${code}`;

export const Invite = { LENGTH, clean, parse, fromHash, link };
