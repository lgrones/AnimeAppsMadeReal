import type { Fairy } from '@domain/fairy';
import type { Session } from '@domain/session';
import { AdminBadge } from '@presentation/components/AdminBadge';
import { ActionButton } from '@presentation/components/dialogs/ActionButton';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { NameForm } from '@presentation/components/dialogs/NameForm';
import { SiteLinks } from '@presentation/components/dialogs/SiteLinks';
import { useAction } from '@presentation/components/dialogs/useAction';
import { Account } from '@services/firebase';
import { FairyChoice } from '@presentation/components/messenger/FairyChoice';
import { forgetDrafts } from '@presentation/components/messenger/useDraft';
import { Avatar } from './Avatar';
import { InstallButton } from './InstallButton';
import { NotificationSettings } from './NotificationSettings';
import { Card, Screen } from './Screen';
import { SoundSwitch } from './SoundSwitch';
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
                            <h3>{session.name} <AdminBadge uid={session.uid} /></h3>
                        </div>
                        {session.isBanned ? <p>This account can no longer write here.</p> : <NameForm key={session.name} initialName={session.name ?? ''} savedName={session.name ?? ''} />}
                    </Card>
                    {!session.isBanned && (
                        <>
                            <Card>
                                <h3>Your fairy</h3>
                                <FairyChoice selected={fairy} onSelect={onSelectFairy} />
                                <p className="hint">Delivers your messages from now on. You can also switch while you write.</p>
                            </Card>
                            <Card><NotificationSettings uid={session.uid} isAdmin={session.isAdmin} /></Card>
                        </>
                    )}
                </>
            )}
            <Card><SoundSwitch /></Card>
            {isMember && (
                <Card>
                    <ActionButton disabled={isBusy} onClick={() => run(Account.logout, forgetDrafts)}>Log out</ActionButton>
                    {!session.isBanned && (
                        <ConfirmButton label="Delete account" title="Delete account?" action="Delete everything" cancel="Keep my account" disabled={isBusy} onConfirm={() => Account.remove().then(forgetDrafts)}>
                            <p>This deletes your account, your name, all your messages and your private chats, for the other people too.</p>
                            <p>It happens right away and can't be undone.</p>
                        </ConfirmButton>
                    )}
                    {error && <p className="error" role="alert">{error}</p>}
                </Card>
            )}
            <Card>
                <InstallButton />
                <SiteLinks />
            </Card>
        </Screen>
    );
};
