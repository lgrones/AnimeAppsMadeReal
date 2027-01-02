import { initializeApp } from 'firebase-admin/app';
import { defineSecret, defineString } from 'firebase-functions/params';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onValueCreated } from 'firebase-functions/v2/database';
import { type CallableRequest, HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { deleteAccount as deleteAccountUseCase } from './business/accounts/deleteAccount.js';
import { loginWithAnilist } from './business/accounts/loginWithAnilist.js';
import { saveProfile as saveProfileUseCase } from './business/accounts/saveProfile.js';
import { forwardReport } from './business/errors/forwardReport.js';
import { acceptInvite as acceptInviteUseCase } from './business/invites/acceptInvite.js';
import { createInvite as createInviteUseCase } from './business/invites/createInvite.js';
import { readInvite as readInviteUseCase } from './business/invites/readInvite.js';
import { deleteMessage as deleteMessageUseCase } from './business/messages/deleteMessage.js';
import { editMessage as editMessageUseCase } from './business/messages/editMessage.js';
import { reportMessage as reportMessageUseCase } from './business/messages/reportMessage.js';
import { sendMessage as sendMessageUseCase } from './business/messages/sendMessage.js';
import { moderate as moderateUseCase } from './business/moderation/moderate.js';
import { notifyAboutPrivateMessage } from './business/notifications/notifyAboutPrivateMessage.js';
import { notifyAboutPublicMessage } from './business/notifications/notifyAboutPublicMessage.js';
import { notifyAboutPrivateReport, notifyAboutReport } from './business/notifications/notifyAboutReport.js';
import { saveDevice as saveDeviceUseCase } from './business/notifications/saveDevice.js';
import { blockUser as blockUserUseCase } from './business/privateChats/blockUser.js';
import { deletePrivateMessage as deletePrivateMessageUseCase } from './business/privateChats/deletePrivateMessage.js';
import { editPrivateMessage as editPrivateMessageUseCase } from './business/privateChats/editPrivateMessage.js';
import { reportPrivateMessage as reportPrivateMessageUseCase } from './business/privateChats/reportPrivateMessage.js';
import { sendPrivateMessage as sendPrivateMessageUseCase } from './business/privateChats/sendPrivateMessage.js';
import type { Caller } from './domain/caller.js';
import { Refusal } from './domain/refusal.js';
import { Errors } from './services/sentry/index.js';

// Only set for the live project, so the emulators send nothing.
Errors.start(process.env['SENTRY_DSN']);

initializeApp();

// The instance limit also caps the bill if somebody floods the functions.
setGlobalOptions({ region: 'europe-west1', maxInstances: 3, memory: '256MiB' });

type Input = Record<string, unknown>;

const callerOf = ({ auth }: CallableRequest): Caller | null =>
    auth ? { uid: auth.uid, isGuest: auth.token.firebase.sign_in_provider === 'anonymous' } : null;

const reportAndThrow = async (error: unknown): Promise<never> => {
    await Errors.report(error);

    throw error;
};

/** Refusals reach the browser with their reason. Anything else is reported and becomes an opaque "internal" error. */
const refusalToHttp = async (error: unknown): Promise<never> => {
    if (error instanceof Refusal) throw new HttpsError('failed-precondition', error.reason, { reason: error.reason, ...(error.seconds ? { seconds: error.seconds } : {}) });

    return reportAndThrow(error);
};

const endpoint = <T>(useCase: (caller: Caller | null, input: Input) => Promise<T>) =>
    onCall(request => useCase(callerOf(request), request.data ?? {}).catch(refusalToHttp));

export const saveProfile = endpoint(saveProfileUseCase);

export const deleteAccount = endpoint(deleteAccountUseCase);

export const sendMessage = endpoint(sendMessageUseCase);

export const deleteMessage = endpoint(deleteMessageUseCase);

export const editMessage = endpoint(editMessageUseCase);

export const reportMessage = endpoint(reportMessageUseCase);

export const sendPrivateMessage = endpoint(sendPrivateMessageUseCase);

export const deletePrivateMessage = endpoint(deletePrivateMessageUseCase);

export const editPrivateMessage = endpoint(editPrivateMessageUseCase);

export const reportPrivateMessage = endpoint(reportPrivateMessageUseCase);

export const blockUser = endpoint(blockUserUseCase);

export const createInvite = endpoint(createInviteUseCase);

export const readInvite = endpoint(readInviteUseCase);

export const acceptInvite = endpoint(acceptInviteUseCase);

export const moderate = endpoint(moderateUseCase);

export const saveDevice = endpoint(saveDeviceUseCase);

const clientId = defineString('ANILIST_CLIENT_ID', { default: '' });
const redirectUri = defineString('ANILIST_REDIRECT_URI', { default: 'https://www.aniapps.dev/anilist' });
const clientSecret = defineSecret('ANILIST_CLIENT_SECRET');

export const anilistLogin = onCall({ secrets: [clientSecret] }, request =>
    loginWithAnilist(request.data ?? {}, {
        clientId: clientId.value(),
        clientSecret: clientSecret.value(),
        redirectUri: redirectUri.value(),
    }).catch(refusalToHttp),
);

const pushPublicKey = defineString('PUSH_PUBLIC_KEY', { default: '' });
const pushContact = defineString('PUSH_CONTACT', { default: 'https://www.aniapps.dev' });
const pushPrivateKey = defineSecret('PUSH_PRIVATE_KEY');

const pushSender = () => ({ publicKey: pushPublicKey.value(), privateKey: pushPrivateKey.value(), contact: pushContact.value() });

// Has to be where the database is. The emulator always places its database in the USA.
const databaseRegion = process.env['FUNCTIONS_EMULATOR'] === 'true' ? 'us-central1' : 'europe-west1';

// These follow the database instead of being part of sending, so nobody has to wait for other people's notifications.
export const onPublicMessage = onValueCreated({ ref: '/messages/{id}', region: databaseRegion, secrets: [pushPrivateKey] }, ({ data }) =>
    notifyAboutPublicMessage('messages', data.val(), pushSender()).catch(reportAndThrow),
);

export const onIdea = onValueCreated({ ref: '/ideas/{id}', region: databaseRegion, secrets: [pushPrivateKey] }, ({ data }) =>
    notifyAboutPublicMessage('ideas', data.val(), pushSender()).catch(reportAndThrow),
);

export const onPrivateMessage = onValueCreated({ ref: '/chats/{chat}/messages/{id}', region: databaseRegion, secrets: [pushPrivateKey] }, ({ data, params }) =>
    notifyAboutPrivateMessage(params.chat, data.val(), pushSender()).catch(reportAndThrow),
);

export const onReport = onValueCreated({ ref: '/reports/{id}', region: databaseRegion, secrets: [pushPrivateKey] }, ({ data, params }) =>
    notifyAboutReport(params.id, data.val(), pushSender()).catch(reportAndThrow),
);

export const onPrivateReport = onValueCreated({ ref: '/privateReports/{id}', region: databaseRegion, secrets: [pushPrivateKey] }, ({ data }) =>
    notifyAboutPrivateReport(data.val(), pushSender()).catch(reportAndThrow),
);

/** Reached as /problem on the site, see firebase.json. */
export const problem = onRequest(async (request, response) => {
    response.status(request.method === 'POST' ? await forwardReport(request.rawBody, process.env['SENTRY_BROWSER_DSN']) : 405).end();
});
