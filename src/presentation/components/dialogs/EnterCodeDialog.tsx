import { type SubmitEvent, useState } from 'react';
import { Invite } from '@domain/invite';
import { Dialog } from './Dialog';

/** For invitations that arrive as a code instead of a link. */
export const EnterCodeDialog = ({ onEnter, onClose }: { onEnter: (code: string) => void; onClose: () => void }) => {
    const [text, setText] = useState('');
    const [isWrong, setIsWrong] = useState(false);

    const submit = (event: SubmitEvent) => {
        event.preventDefault();

        const code = Invite.parse(text);

        if (code) onEnter(code);
        else setIsWrong(true);
    };

    return (
        <Dialog title="Enter a code" onClose={onClose}>
            <form onSubmit={submit}>
                <label>
                    Code or link
                    <input value={text} placeholder="ABCD-2345" onChange={event => setText(event.target.value)} required autoComplete="off" autoCapitalize="characters" />
                </label>
                {isWrong && <p className="error" role="alert">That is not a complete code. It has 8 letters and numbers.</p>}
                <button type="submit" className="primary" disabled={!text.trim()}>Continue</button>
            </form>
        </Dialog>
    );
};
