import type { Session } from '@domain/session';
import { Account } from '@services/firebase';
import { Dialog } from './Dialog';
import { NameForm } from './NameForm';
import { SiteLinks } from './SiteLinks';
import { useAction } from './useAction';

/** Login first, then the name. The session decides which of the two is still missing. */
export const LoginDialog = ({ session, onClose }: { session: Session; onClose: () => void }) => {
    const { run, isBusy, error } = useAction();
    const { loginAsTestUser } = Account;

    if (session.kind === 'member') {
        return (
            <Dialog title="Choose a name" onClose={onClose}>
                <NameForm initialName={Account.suggestedName()} onSaved={onClose} />
            </Dialog>
        );
    }

    return (
        <Dialog title="Log in to write" onClose={onClose}>
            <p>Everyone can read along. To write, log in and pick a name.</p>
            <button type="button" className="primary" disabled={isBusy} onClick={() => run(Account.loginWithGoogle)}>Continue with Google</button>
            {Account.hasAnilistLogin && (
                <button type="button" className="primary" disabled={isBusy} onClick={Account.startAnilistLogin}>Continue with AniList</button>
            )}
            {loginAsTestUser && (
                <button type="button" disabled={isBusy} onClick={() => run(() => loginAsTestUser(crypto.randomUUID()))}>Continue as test user</button>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <SiteLinks />
        </Dialog>
    );
};
