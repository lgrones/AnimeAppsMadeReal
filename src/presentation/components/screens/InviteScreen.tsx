import type { Session } from '@domain/session';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { CodeForm } from './CodeForm';
import { InviteLink } from './InviteLink';
import { Card, Screen } from './Screen';

/** Everything about invitations: sending the own one, and entering one from somebody else. */
export const InviteScreen = ({ session, onEnterCode }: { session: Session; onEnterCode: (code: string) => void }) => {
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
            </Card>
            <Card><CodeForm onEnter={onEnterCode} /></Card>
        </Screen>
    );
};
