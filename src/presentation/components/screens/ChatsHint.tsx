import { useState } from 'react';
import type { Session } from '@domain/session';
import { LoginDialog } from '@presentation/components/dialogs/LoginDialog';

interface Props {
    session: Session;
    onInvite: () => void;
}

/** What to do about having no private chats. The link in it does it. */
export const ChatsHint = ({ session, onInvite }: Props) => {
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    if (session.kind === 'loading' || (session.kind === 'member' && session.isBanned)) return null;

    if (session.kind === 'member' && session.name !== null) {
        return (
            <p className="note">
                For a private chat, <button type="button" className="link" onClick={onInvite}>invite a friend</button> or tap a message in the public chat.
            </p>
        );
    }

    return (
        <>
            <p className="note">
                <button type="button" className="link" onClick={() => setIsLoggingIn(true)}>{session.kind === 'guest' ? 'Log in' : 'Choose a name'}</button> to write to someone privately.
            </p>
            {isLoggingIn && <LoginDialog session={session} onClose={() => setIsLoggingIn(false)} />}
        </>
    );
};
