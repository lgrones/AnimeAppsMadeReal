const MAX_BYTES = 200_000;

/** The first line of a report says which Sentry project it is for. Without this check, anybody could send to other projects through this site. */
const isFor = (envelope: Buffer, dsn: string): boolean => {
    if (envelope.length > MAX_BYTES) return false;

    const [header = ''] = envelope.toString('utf8').split('\n', 1);

    try {
        return (JSON.parse(header) as { dsn?: unknown } | null)?.dsn === dsn;
    } catch {
        return false;
    }
};

export const ErrorReport = { MAX_BYTES, isFor };
