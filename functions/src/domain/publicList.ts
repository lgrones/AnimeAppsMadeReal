/** Where public messages are stored: those of the public chat, and those of the room for ideas and news. */
const ALL = ['messages', 'ideas'] as const;

export type PublicList = (typeof ALL)[number];

/** The list for what a browser calls the room. Pages from before there was a second one don't name any. */
const ofRoom = (room: unknown): PublicList | null => {
    if (room === undefined || room === 'public') return 'messages';

    return room === 'ideas' ? 'ideas' : null;
};

export const PublicList = { ALL, ofRoom };
