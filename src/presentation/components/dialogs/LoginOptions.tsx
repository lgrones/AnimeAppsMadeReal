import type { Session } from '@domain/session';
import { Account } from '@services/firebase';
import { NameForm } from './NameForm';
import { useAction } from './useAction';

/** Login first, then the name. The session decides which of the two is still missing. */
export const LoginOptions = ({ session, onDone }: { session: Session; onDone?: () => void }) => {
    const { run, isBusy, error } = useAction();
    const { loginAsTestUser } = Account;

    if (session.kind === 'member') return <NameForm initialName={Account.suggestedName()} onSaved={onDone} />;

    return (
        <>
            <button type="button" className="primary" disabled={isBusy} onClick={() => run(Account.loginWithGoogle)}>Continue with Google</button>
            {Account.hasAnilistLogin && (
                <button type="button" className="primary" disabled={isBusy} onClick={Account.startAnilistLogin}>Continue with AniList</button>
            )}
            {loginAsTestUser && (
                <button type="button" disabled={isBusy} onClick={() => run(() => loginAsTestUser(crypto.randomUUID()))}>Continue as test user</button>
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </>
    );
};
