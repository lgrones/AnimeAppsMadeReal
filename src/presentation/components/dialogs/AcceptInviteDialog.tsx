import { useEffect, useState } from 'react';
import type { Invitation } from '@domain/invite';
import type { Partner } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { explain } from '@presentation/explain';
import { Invites } from '@services/firebase';
import { ActionButton } from './ActionButton';
import { Dialog } from './Dialog';
import { LoginDialog } from './LoginDialog';
import { useAction } from './useAction';

interface Props {
    code: string;
    /** What is known about it already, because the code was typed. */
    known: Invitation | null;
    session: Session;
    onAccepted: (partner: Partner) => void;
    onClose: () => void;
}

/** Asks before accepting, because that shows the inviter who opened their link. */
export const AcceptInviteDialog = ({ code, known, session, onAccepted, onClose }: Props) => {
    const [invite, setInvite] = useState(known);
    const [problem, setProblem] = useState<string | null>(null);
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const { run, isBusy, error } = useAction();
    const ownUid = session.kind === 'member' ? session.uid : null;
    const isReady = session.kind === 'member' && session.name !== null;

    // Asked again after a login, because it might be the user's own invitation.
    useEffect(() => {
        let isCurrent = true;

        Invites.read({ code }).then(
            found => isCurrent && setInvite(found),
            (reason: unknown) => isCurrent && setProblem(explain(reason)),
        );

        return () => { isCurrent = false; };
    }, [code, ownUid]);

    if (isLoggingIn && !isReady) return <LoginDialog session={session} onClose={() => setIsLoggingIn(false)} />;

    const accept = () =>
        run(async () => {
            const { uid, name } = await Invites.accept({ code });

            onAccepted({ uid, name, fairy: null });
        });

    return (
        <Dialog title="Invitation" onClose={onClose}>
            {!invite && !problem && <p>One moment…</p>}
            {problem && <p role="alert">{problem}</p>}
            {invite?.isOwn && <p>This is your own invitation. Send it to somebody else.</p>}
            {invite && !invite.isOwn && (
                <>
                    <p><strong>{invite.name}</strong>{invite.isFromAdmin && <> <span className="admin">Admin</span></>} would like to write to you privately.</p>
                    {isReady ? (
                        <ActionButton className="primary" disabled={isBusy} onClick={accept}>Accept</ActionButton>
                    ) : (
                        <button type="button" className="primary" disabled={session.kind === 'loading'} onClick={() => setIsLoggingIn(true)}>
                            {session.kind === 'member' ? 'Choose a name to accept' : 'Log in to accept'}
                        </button>
                    )}
                    <button type="button" onClick={onClose}>Not now</button>
                </>
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </Dialog>
    );
};
