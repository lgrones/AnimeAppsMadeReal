import type { Message } from '@domain/message';
import { Moderation } from '@services/firebase';
import { ConfirmButton } from './ConfirmButton';

interface Props {
    author: Pick<Message, 'uid' | 'name'>;
    disabled?: boolean;
    onBanned?: () => void;
}

/** Bans the author of a message. Only for admins. */
export const BanButton = ({ author: { uid, name }, disabled, onBanned }: Props) => {
    const ban = async () => {
        await Moderation.run({ action: 'ban', id: uid });
        onBanned?.();
    };

    return (
        <ConfirmButton label={<>Ban<span className="visually-hidden"> {name}</span></>} title={`Ban ${name}?`} action="Ban" disabled={disabled} onConfirm={ban}>
            <p>They can no longer write here, and all their messages are removed.</p>
        </ConfirmButton>
    );
};
