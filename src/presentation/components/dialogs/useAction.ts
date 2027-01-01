import { useState } from 'react';
import { type OwnSentences, Refusal } from '@domain/refusal';

/** Runs one action at a time and turns its failure into a sentence. */
export const useAction = (own?: OwnSentences) => {
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async (action: () => Promise<unknown>, onDone?: () => void) => {
        setIsBusy(true);
        setError(null);

        try {
            await action();
            onDone?.();
        } catch (reason) {
            setError(Refusal.explain(reason, own));
        } finally {
            setIsBusy(false);
        }
    };

    return { run, isBusy, error, clearError: () => setError(null) };
};
