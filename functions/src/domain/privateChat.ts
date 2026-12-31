/** The chat of two people always has the same id, no matter who starts it. */
const idFor = (a: string, b: string): string => [a, b].toSorted().join('_');

interface Progress {
    /** Who wrote first, null if nobody has yet. */
    opener: string | null;
    isAnswered: boolean | null;
}

/** Until the other person has written back, whoever opened the chat can't write any more. */
const mayWrite = ({ opener, isAnswered }: Progress, uid: string): boolean => isAnswered === true || opener !== uid;

export const PrivateChat = { idFor, mayWrite };
