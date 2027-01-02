import type { CSSProperties, RefObject } from 'react';
import { ArcText } from '@domain/arcText';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import { AdminBadge } from '@presentation/components/AdminBadge';
import { Avatar } from '@presentation/components/screens/Avatar';
import styles from './MessageList.module.css';

/** So close to the oldest message, in pixels, the ones before it are loaded. */
const NEAR_OLDEST = 300;

interface Props {
    /** Oldest first. */
    messages: Message[];
    listRef: RefObject<HTMLDivElement | null>;
    onSelectMessage: (message: Message) => void;
    onReachOldest: () => void;
}

const colorsOf = (fairy: Fairy): CSSProperties => {
    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

const Entry = ({ message, onSelect }: { message: Message; onSelect: () => void }) => (
    <li className={styles['entry']}>
        <Avatar of={message.fairy} />
        <button type="button" className={styles['message']} style={colorsOf(message.fairy)} onClick={onSelect}>
            <span className={styles['head']}>
                <span><strong>{message.name}</strong> <AdminBadge uid={message.uid} /></span>
                <span className={styles['when']}>{Message.timeLabel(message)}{message.isEdited && ' · edited'}</span>
            </span>
            <span className={styles['text']} lang={Message.languageOf(message)}>
                {ArcText.runsOf(message.text).map((run, index) => (ArcText.staysWhole(run) ? <span key={index} className={styles['whole']}>{run}</span> : run))}
            </span>
        </button>
    </li>
);

/** Messages straight below each other, newest last. For rooms in which people write more than fits well on an arc. */
export const MessageList = ({ messages, listRef, onSelectMessage, onReachOldest }: Props) => {
    const onScroll = () => {
        const list = listRef.current;
        if (!list) return;

        // Counted from the newest message, and negative further up. See the styles.
        const hiddenAbove = list.scrollHeight - list.clientHeight + list.scrollTop;

        if (hiddenAbove < NEAR_OLDEST) onReachOldest();
    };

    return (
        <div ref={listRef} className={styles['list']} onScroll={onScroll}>
            <ol>
                {messages.map(message => <Entry key={message.id} message={message} onSelect={() => onSelectMessage(message)} />)}
            </ol>
        </div>
    );
};
