import { type SubmitEvent, useState } from 'react';
import { Account } from '@services/firebase';
import { useAction } from './useAction';

interface Props {
    initialName: string;
    onSaved?: () => void;
}

export const NameForm = ({ initialName, onSaved }: Props) => {
    const [name, setName] = useState(initialName);
    const { run, isBusy, error } = useAction();

    const save = (event: SubmitEvent) => {
        event.preventDefault();
        void run(() => Account.saveProfile({ name }), onSaved);
    };

    return (
        <form onSubmit={save}>
            <label>
                Display name
                <input value={name} onChange={event => setName(event.target.value)} maxLength={20} required autoComplete="nickname" />
            </label>
            <p className="hint">Everyone can see this name next to your messages.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="primary" disabled={isBusy || !name.trim()}>Save name</button>
        </form>
    );
};
