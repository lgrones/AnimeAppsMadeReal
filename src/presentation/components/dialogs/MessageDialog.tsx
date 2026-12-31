import type { Message } from '@domain/message';
import type { Session } from '@domain/session';
import { Dialog } from './Dialog';
import { MessageCard } from './MessageCard';

export const MessageDialog = ({ message, session, onClose }: { message: Message; session: Session; onClose: () => void }) => (
    <Dialog title="Message" onClose={onClose}>
        <MessageCard message={message} session={session} onRemoved={onClose} />
    </Dialog>
);
