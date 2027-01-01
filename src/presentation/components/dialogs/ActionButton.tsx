import { type ComponentProps, type MouseEvent, useState } from 'react';

interface Props extends Omit<ComponentProps<'button'>, 'onClick'> {
    /** The button shows that it is busy until this is done. */
    onClick: (event: MouseEvent) => Promise<unknown>;
}

/** A button for anything that takes a moment. */
export const ActionButton = ({ onClick, disabled, ...rest }: Props) => {
    const [isRunning, setIsRunning] = useState(false);

    const click = async (event: MouseEvent) => {
        setIsRunning(true);

        try {
            await onClick(event);
        } finally {
            setIsRunning(false);
        }
    };

    return <button type="button" {...rest} aria-busy={isRunning} disabled={disabled || isRunning} onClick={click} />;
};
