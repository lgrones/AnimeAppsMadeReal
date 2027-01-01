import type { Session } from '@domain/session';
import { Dialog } from './Dialog';
import { LoginOptions } from './LoginOptions';
import { SiteLinks } from './SiteLinks';

/** The login on top of a chat, for whoever wants to write right now. */
export const LoginDialog = ({ session, onClose }: { session: Session; onClose: () => void }) => {
    const isMember = session.kind === 'member';

    return (
        <Dialog title={isMember ? 'Choose a name' : 'Log in to write'} onClose={onClose}>
            {!isMember && <p>Everyone can read along. To write, log in and pick a name.</p>}
            <LoginOptions session={session} onDone={onClose} />
            {!isMember && <SiteLinks />}
        </Dialog>
    );
};
