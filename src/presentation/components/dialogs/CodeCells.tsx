import { Invite } from '@domain/invite';
import styles from './Code.module.css';

interface Props {
    code: string;
    /** Where the next letter goes, if that is not behind the last one. */
    next?: number | null;
}

/** The code of an invitation in two groups of four boxes. Nobody has to wonder about a hyphen that way. */
export const CodeCells = ({ code, next }: Props) => (
    <span className={styles['cells']}>
        {Array.from({ length: Invite.LENGTH }, (_, index) => (
            <span key={index} data-next={index === (next ?? code.length)}>{code[index]}</span>
        ))}
    </span>
);
