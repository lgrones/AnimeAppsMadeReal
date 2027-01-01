import { ErrorReport } from '../../domain/errorReport.js';
import { Errors } from '../../services/sentry/index.js';

/**
 * Takes an error report from a browser to Sentry. Ad blockers stop browsers from doing that themselves. It also keeps
 * the visitor's IP address from Sentry. Returns the HTTP status to answer with.
 */
export const forwardReport = async (envelope: Buffer | undefined, dsn: string | undefined): Promise<number> => {
    if (!envelope || !dsn || !ErrorReport.isFor(envelope, dsn)) return 400;

    try {
        return await Errors.forward(envelope, dsn);
    } catch (error) {
        // Not reported: if Sentry can't be reached, that would fail as well.
        console.error('Could not pass on an error report', error);

        return 502;
    }
};
