import {
    captureException, contextLinesIntegration, type ExhaustiveDataCollection, flush, functionToStringIntegration, init, linkedErrorsIntegration, nodeContextIntegration,
    onUncaughtExceptionIntegration, onUnhandledRejectionIntegration,
} from '@sentry/node';

/** Sentry collects all of this unless told otherwise. Requests contain private messages, so none of it may leave. */
const dataCollection: ExhaustiveDataCollection = {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    hostName: false,
    stackFrameVariables: false,
    frameContextLines: 5,
};

/** Without a DSN nothing is sent, which is how the emulators run. */
const start = (dsn: string | undefined) => {
    if (!dsn) return;

    init({
        dsn,
        dataCollection,
        environment: 'production',
        // Instead of the usual ones, which also record console output and outgoing requests.
        defaultIntegrations: [
            functionToStringIntegration(),
            linkedErrorsIntegration(),
            contextLinesIntegration(),
            nodeContextIntegration(),
            onUncaughtExceptionIntegration(),
            onUnhandledRejectionIntegration(),
        ],
    });
};

/** Waits until the error is sent, because a function gets no more computing time once it has answered. */
const report = async (error: unknown) => {
    // Set by Firebase to the name of the function that is running.
    captureException(error, { tags: { function: process.env['FUNCTION_TARGET'] ?? 'unknown' } });

    await flush(2_000);
};

/** Passes on a report from a browser. Returns the status Sentry answered with, which tells the browser when to slow down. */
const forward = async (envelope: Buffer, dsn: string): Promise<number> => {
    const { origin, pathname } = new URL(dsn);

    const response = await fetch(`${origin}/api${pathname}/envelope/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-sentry-envelope' },
        body: new Uint8Array(envelope),
        signal: AbortSignal.timeout(5_000),
    });

    return response.status;
};

export const Errors = { start, report, forward };
