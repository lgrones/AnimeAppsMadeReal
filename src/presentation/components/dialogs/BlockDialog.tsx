import type { PrivateChat } from '@domain/privateChat';
import { Chat } from '@services/firebase';
import { ActionButton } from './ActionButton';
import { Dialog } from './Dialog';
import { useAction } from './useAction';

/** Asks before blocking. The way back is where the input was. */
export const BlockDialog = ({ chat, onClose }: { chat: PrivateChat; onClose: () => void }) => {
    const { run, isBusy, error } = useAction();
    const { partner } = chat;

    const block = () => run(() => Chat.blockUser({ uid: partner.uid, isBlocked: true }), onClose);

    return (
        <Dialog title={`Block ${partner.name}?`} onClose={onClose}>
            <p>After blocking, neither of you can write in this chat. You can undo it at any time.</p>
            <p className="hint">To report something, tap the message. The admin then sees that message, but nothing else from this chat.</p>
            <ActionButton className="danger" disabled={isBusy} onClick={block}>Block</ActionButton>
            {error && <p className="error" role="alert">{error}</p>}
        </Dialog>
    );
};
