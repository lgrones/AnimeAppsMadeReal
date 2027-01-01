import type { PrivateChat } from '@domain/privateChat';
import { Chat } from '@services/firebase';
import { ActionButton } from './ActionButton';
import { Dialog } from './Dialog';
import { useAction } from './useAction';

export const BlockDialog = ({ chat, onClose }: { chat: PrivateChat; onClose: () => void }) => {
    const { run, isBusy, error } = useAction();
    const { partner, isBlocked } = chat;

    const toggle = () => run(() => Chat.blockUser({ uid: partner.uid, isBlocked: !isBlocked }), onClose);

    return (
        <Dialog title={partner.name} onClose={onClose}>
            <p>
                {isBlocked
                    ? 'You blocked this person. Unblock them to write to each other again.'
                    : 'After blocking, neither of you can write in this chat. You can undo it at any time.'}
            </p>
            {!isBlocked && <p className="hint">To report something, tap the message. The admin then sees that message, but nothing else from this chat.</p>}
            <ActionButton className={isBlocked ? 'primary' : 'danger'} disabled={isBusy} onClick={toggle}>
                {isBlocked ? 'Unblock' : 'Block'}
            </ActionButton>
            {error && <p className="error" role="alert">{error}</p>}
        </Dialog>
    );
};
