import { useEffect, useState } from 'react';
import { useAction } from '@presentation/components/dialogs/useAction';

const SHOWN_MS = 2_500;

/** Copies text, and says so for a moment. */
export const useCopy = () => {
    const [isCopied, setIsCopied] = useState(false);
    const { run, error } = useAction();

    useEffect(() => {
        if (!isCopied) return;

        const timer = setTimeout(() => setIsCopied(false), SHOWN_MS);

        return () => clearTimeout(timer);
    }, [isCopied]);

    const copy = (text: string) => run(() => navigator.clipboard.writeText(text), () => setIsCopied(true));

    return { isCopied, copy, error };
};
