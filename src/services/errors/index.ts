import {
    browserApiErrorsIntegration, captureException, dedupeIntegration, type ErrorEvent, eventFiltersIntegration, type ExhaustiveDataCollection, functionToStringIntegration,
    globalHandlersIntegration, httpContextIntegration, init, linkedErrorsIntegration,
} from '@sentry/browser';

// Public by design: it only allows sending errors, not reading them. Keep in sync with functions/.env.aniapps-40fe8.
const DSN = 'https://26351abe478e5245b778f7b4e96faeef@o4512265666101248.ingest.de.sentry.io/4512702885658704';

/** Sentry collects all of this unless told otherwise. Typed so that an update with something new to collect fails the type check. */
const dataCollection: ExhaustiveDataCollection = {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ['User-Agent'] }, response: false },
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

/** The address can contain an invitation code after the "#", or a login code from AniList after the "?". */
const withoutCodes = (url: string): string => url.replace(/[?#].*$/, '');

/** Nobody's bug. The error can also be the cause of another one, and all of them are in this list. */
const isLostConnection = ({ exception }: ErrorEvent): boolean =>
    exception?.values?.some(({ value }) => value?.includes('auth/network-request-failed')) ?? false;

/**
 * Sends errors to Sentry, and nothing else. This folder is not called that, because ad blockers could stop a file with that name.
 * It stores nothing in the browser, which is why there is no cookie banner.
 * Before adding an integration, check that it keeps both true: session replay and tracing don't. Keep in sync with privacy.astro.
 */
const start = () => {
    if (!import.meta.env.PROD) return;

    init({
        dsn: DSN,
        // Through our own site, see firebase.json. Ad blockers stop everything that goes to Sentry directly.
        tunnel: '/problem',
        dataCollection,
        // Instead of the usual ones, which also count visits and record clicks, console output and visited addresses.
        defaultIntegrations: [
            eventFiltersIntegration(),
            functionToStringIntegration(),
            browserApiErrorsIntegration(),
            globalHandlersIntegration(),
            linkedErrorsIntegration(),
            dedupeIntegration(),
            httpContextIntegration(),
        ],
        sendClientReports: false,
        beforeSend: event => {
            if (isLostConnection(event)) return null;

            if (event.request?.url) event.request.url = withoutCodes(event.request.url);

            return event;
        },
    });
};

/** For errors that are caught. All others are found without this. */
const report = (error: unknown) => {
    if (navigator.onLine) captureException(error);
};

/** For failures that nobody is told about, because the site works without it. */
const note = (message: string, cause: unknown) => {
    console.warn(message, cause);
    report(new Error(message, { cause }));
};

export const Errors = { start, report, note };
