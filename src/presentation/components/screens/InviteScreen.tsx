import type { Session } from '@domain/session';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { InviteLink } from './InviteLink';
import { Card, Screen } from './Screen';

const Content = ({ session }: { session: Session }) => {
    if (session.kind !== 'member' || session.name === null) {
        return (
            <Card>
                <h3>Invite a friend</h3>
                <p>Log in to get a link of your own. Whoever opens it can write to you privately.</p>
                <LoginOptions session={session} />
            </Card>
        );
    }

    return session.isBanned ? <Card><p>This account can no longer write here.</p></Card> : <InviteLink />;
};

/** The own invitation. Codes from others are entered on the screen with the chats. */
export const InviteScreen = ({ session }: { session: Session }) => (
    <Screen title="Invite">
        <Content session={session} />
        <p className="note">Private chats are not end-to-end encrypted, so better not share any secrets there. <a href="/privacy">Privacy</a></p>
    </Screen>
);
