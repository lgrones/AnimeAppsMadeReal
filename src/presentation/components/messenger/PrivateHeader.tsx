import { ArrowLeft, Ban } from 'lucide-react';
import type { Partner } from '@domain/privateChat';
import { FairyIcon } from '@presentation/components/chats/FairyIcon';

interface Props {
    partner: Partner;
    onBack: () => void;
    /** Missing until there is a chat to block. */
    onBlock?: () => void;
}

/** Shows that this is a private chat, and with whom. */
export const PrivateHeader = ({ partner, onBack, onBlock }: Props) => (
    <header className="glass-header">
        <button type="button" aria-label="Back to the public chat" onClick={onBack}><ArrowLeft size={22} aria-hidden="true" /></button>
        <FairyIcon fairy={partner.fairy} />
        <h2>{partner.name}</h2>
        {onBlock && <button type="button" aria-label={`Block ${partner.name}`} onClick={onBlock}><Ban size={20} aria-hidden="true" /></button>}
    </header>
);
