import { type SubmitEvent, useState } from 'react';
import { Invite } from '@domain/invite';

/** For invitations that arrive as a code instead of a link. */
export const CodeForm = ({ onEnter }: { onEnter: (code: string) => void }) => {
    const [text, setText] = useState('');
    const [isWrong, setIsWrong] = useState(false);

    const submit = (event: SubmitEvent) => {
        event.preventDefault();

        const code = Invite.parse(text);

        setIsWrong(code === null);

        if (code) onEnter(code);
    };

    return (
        <form onSubmit={submit}>
            <h3>Got a code?</h3>
            <label>
                Code or link
                <input value={text} placeholder="ABCD-2345" onChange={event => setText(event.target.value)} required autoComplete="off" autoCapitalize="characters" />
            </label>
            {isWrong && <p className="error" role="alert">That is not a complete code. It has 8 letters and numbers.</p>}
            <button type="submit" disabled={!text.trim()}>Continue</button>
        </form>
    );
};
