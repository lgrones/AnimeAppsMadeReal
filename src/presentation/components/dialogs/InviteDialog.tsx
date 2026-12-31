import { useEffect, useState } from 'react';
import { Invite } from '@domain/invite';
import { Invites } from '@services/firebase';
import { ConfirmButton } from './ConfirmButton';
import { Dialog } from './Dialog';
import { useAction } from './useAction';

const TITLE = 'Write to me in the Yuuki Yuuna Messenger';

/** Shows the own invitation, to be sent to anybody. */
export const InviteDialog = ({ onClose }: { onClose: () => void }) => {
    const [code, setCode] = useState<string | null>(null);
    const [isCopied, setIsCopied] = useState(false);
    const { run, isBusy, error } = useAction();
    const link = code ? Invite.link(location.origin, code) : '';

    const load = (renew: boolean) =>
        run(async () => {
            setCode((await Invites.create({ renew })).code);
            setIsCopied(false);
        });

    // Only the first time: afterwards it is up to the user to ask for a new link.
    // oxlint-disable-next-line react/exhaustive-deps
    useEffect(() => { void load(false); }, []);

    const copy = () => run(() => navigator.clipboard.writeText(link), () => setIsCopied(true));

    // Closing the share sheet without choosing anything is reported as an error, but isn't one.
    const share = () => navigator.share({ title: TITLE, url: link }).catch(() => {});

    return (
        <Dialog title="Invite someone" onClose={onClose}>
            <p>Send this link to a friend. You can then write to each other privately.</p>
            <label>
                Your link
                <input value={link} placeholder="One moment…" readOnly onFocus={event => event.target.select()} />
            </label>
            {code && <p className="hint">Or let them enter the code <strong>{Invite.format(code)}</strong></p>}
            <button type="button" className="primary" disabled={!code || isBusy} onClick={copy}>{isCopied ? 'Copied' : 'Copy link'}</button>
            {'share' in navigator && <button type="button" disabled={!code} onClick={share}>Share…</button>}
            {code && (
                <ConfirmButton label="Replace link" question="The old link will stop working. Replace it?" disabled={isBusy} onConfirm={() => load(true)} />
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </Dialog>
    );
};
