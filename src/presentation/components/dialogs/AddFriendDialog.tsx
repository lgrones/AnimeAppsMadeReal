import { type SubmitEvent, useState } from 'react';
import { type Invitation, Invite } from '@domain/invite';
import { Invites } from '@services/firebase';
import { CodeField } from './CodeField';
import { Dialog } from './Dialog';
import { useAction } from './useAction';

/** Most likely a typo. The usual sentence is about links, which have none. */
const OWN_SENTENCES = { 'invite-gone': 'There is no invitation with this code. Please check it for typos.' };

interface Props {
    onEnter: (code: string, invitation: Invitation) => void;
    /** For those who have no code, because it is them who wants to invite somebody. */
    onInvite: () => void;
    onClose: () => void;
}

/** For invitations that arrive as a code instead of a link. */
export const AddFriendDialog = ({ onEnter, onInvite, onClose }: Props) => {
    const [text, setText] = useState('');
    const { run, isBusy, error, clearError } = useAction(OWN_SENTENCES);
    const code = Invite.parse(text);

    const write = (next: string) => {
        setText(next);
        clearError();
    };

    const submit = (event: SubmitEvent) => {
        event.preventDefault();

        if (code && !isBusy) void run(async () => onEnter(code, await Invites.read({ code })));
    };

    return (
        <Dialog title="Add a friend" onClose={onClose}>
            <form onSubmit={submit}>
                <p>Type the code your friend gave you.<br/>Or <button type="button" className="link" onClick={onInvite}>invite them yourself</button>.</p>
                <CodeField label="Your friend's code" value={text} onChange={write} />
                {error && <p className="error" role="alert">{error}</p>}
                <button type="submit" className="primary" aria-busy={isBusy} disabled={!code || isBusy}>Continue</button>
            </form>
        </Dialog>
    );
};
