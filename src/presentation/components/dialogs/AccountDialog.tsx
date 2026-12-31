import type { Session } from '@domain/session';
import { Account } from '@services/firebase';
import { ConfirmButton } from './ConfirmButton';
import { Dialog } from './Dialog';
import { NameForm } from './NameForm';
import { SiteLinks } from './SiteLinks';
import { useAction } from './useAction';

interface Props {
    session: Extract<Session, { kind: 'member' }>;
    onClose: () => void;
}

export const AccountDialog = ({ session, onClose }: Props) => {
    const { run, isBusy, error } = useAction();

    return (
        <Dialog title="Your account" onClose={onClose}>
            {!session.isBanned && <NameForm initialName={session.name ?? ''} onSaved={onClose} />}
            {session.isAdmin && <a className="button" href="/admin">Moderation</a>}
            <button type="button" disabled={isBusy} onClick={() => run(Account.logout, onClose)}>Log out</button>
            {!session.isBanned && (
                <ConfirmButton
                    label="Delete account"
                    question="Delete account and all your messages?"
                    disabled={isBusy}
                    onConfirm={() => run(Account.remove, onClose)}
                />
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <SiteLinks />
        </Dialog>
    );
};
