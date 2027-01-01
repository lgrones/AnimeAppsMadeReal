import type { Fairy } from '@domain/fairy';
import type { Session } from '@domain/session';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { NameForm } from '@presentation/components/dialogs/NameForm';
import { SiteLinks } from '@presentation/components/dialogs/SiteLinks';
import { useAction } from '@presentation/components/dialogs/useAction';
import { Account } from '@services/firebase';
import { FairyChoice } from '@presentation/components/messenger/FairyChoice';
import { Avatar } from './Avatar';
import { InstallButton } from './InstallButton';
import { NotificationSettings } from './NotificationSettings';
import { Card, Screen } from './Screen';
import styles from './YouScreen.module.css';

interface Props {
    session: Session;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
}

/** The own account, or the way to get one. */
export const YouScreen = ({ session, fairy, onSelectFairy }: Props) => {
    const { run, isBusy, error } = useAction();
    const isMember = session.kind === 'member' && session.name !== null;

    return (
        <Screen title="You">
            {!isMember && (
                <Card>
                    <p>Everyone can read along. To write, log in and pick a name.</p>
                    <LoginOptions session={session} />
                </Card>
            )}
            {isMember && (
                <>
                    <Card>
                        <div className={styles['person']}>
                            <Avatar of={fairy} />
                            <h3>{session.name}</h3>
                        </div>
                        {session.isBanned ? <p>This account can no longer write here.</p> : <NameForm key={session.name} initialName={session.name ?? ''} />}
                    </Card>
                    {!session.isBanned && (
                        <>
                            <Card>
                                <h3>Your fairy</h3>
                                <FairyChoice selected={fairy} onSelect={onSelectFairy} />
                                <p className="hint">Delivers your messages from now on. You can also switch while you write.</p>
                            </Card>
                            <Card><NotificationSettings uid={session.uid} /></Card>
                        </>
                    )}
                    <Card>
                        {session.isAdmin && <a className="button" href="/admin">Moderation</a>}
                        <button type="button" disabled={isBusy} onClick={() => run(Account.logout)}>Log out</button>
                        {!session.isBanned && (
                            <ConfirmButton label="Delete account" question="Delete account and all your messages?" disabled={isBusy} onConfirm={() => run(Account.remove)} />
                        )}
                        {error && <p className="error" role="alert">{error}</p>}
                    </Card>
                </>
            )}
            <Card>
                <InstallButton />
                <SiteLinks />
            </Card>
        </Screen>
    );
};
