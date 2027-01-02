import type { Session } from '@domain/session';
import { addressOfPlace } from '@presentation/components/messenger/usePlace';
import { Account } from '@services/firebase';
import { ActionButton } from './ActionButton';
import { NameForm } from './NameForm';
import { useAction } from './useAction';

/** Login first, then the name. The session decides which of the two is still missing. */
export const LoginOptions = ({ session, onDone }: { session: Session; onDone?: () => void }) => {
    const { run, isBusy, error } = useAction();
    const { loginAsTestUser } = Account;

    if (session.kind === 'member') return <NameForm initialName={Account.suggestedName()} onSaved={onDone} />;

    return (
        <>
            {Account.hasGoogleLogin && (
                <ActionButton className="primary" disabled={isBusy} onClick={() => run(Account.loginWithGoogle)}>Continue with Google</ActionButton>
            )}
            {Account.hasAnilistLogin && (
                <button type="button" className="primary" disabled={isBusy} onClick={() => Account.startAnilistLogin(addressOfPlace())}>Continue with AniList</button>
            )}
            {loginAsTestUser && (
                <ActionButton className="primary" disabled={isBusy} onClick={() => run(() => loginAsTestUser(crypto.randomUUID()))}>Continue as test user</ActionButton>
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </>
    );
};
