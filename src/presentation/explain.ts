import { type OwnSentences, Refusal } from '@domain/refusal';
import { Errors } from '@services/errors';

/** The sentence to show for a failed action. Everything but an expected "no" is also reported as an error. */
export const explain = (error: unknown, own?: OwnSentences): string => {
    if (!Refusal.isRefusal(error)) Errors.report(error);

    return Refusal.explain(error, own);
};
