import type { Session } from '@domain/session';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { InviteLink } from './InviteLink';
import { Card, Screen } from './Screen';

/** The own invitation. Codes from others are entered on the screen with the chats. */
export const InviteScreen = ({ session }: { session: Session }) => {
    const isMember = session.kind === 'member' && session.name !== null;

    return (
        <Screen title="Invite">
            <Card>
                {isMember && (session.isBanned ? <p>This account can no longer write here.</p> : <InviteLink />)}
                {!isMember && (
                    <>
                        <p>Log in to write privately with friends.</p>
                        <LoginOptions session={session} />
                    </>
                )}
                <p className="hint">Private chats are not end-to-end encrypted, so better not share any secrets there. <a href="/privacy">Privacy</a></p>
            </Card>
        </Screen>
    );
};
