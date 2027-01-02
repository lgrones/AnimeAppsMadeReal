/** Who is using the messenger. `name` is null until a new member has chosen one. */
export type Session =
    | { kind: 'loading' }
    | { kind: 'guest' }
    | { kind: 'member'; uid: string; name: string | null; isAdmin: boolean; isBanned: boolean };

/** Logged in and with a name, so there is nothing left to ask. */
const isComplete = (session: Session): boolean => session.kind === 'member' && session.name !== null;

const canWrite = (session: Session): boolean => session.kind === 'member' && session.name !== null && !session.isBanned;

export const Session = { isComplete, canWrite };
