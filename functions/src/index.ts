import { initializeApp } from 'firebase-admin/app';
import { defineSecret, defineString } from 'firebase-functions/params';
import { setGlobalOptions } from 'firebase-functions/v2';
import { type CallableRequest, HttpsError, onCall } from 'firebase-functions/v2/https';
import { deleteAccount as deleteAccountUseCase } from './business/accounts/deleteAccount.js';
import { loginWithAnilist } from './business/accounts/loginWithAnilist.js';
import { saveProfile as saveProfileUseCase } from './business/accounts/saveProfile.js';
import { acceptInvite as acceptInviteUseCase } from './business/invites/acceptInvite.js';
import { createInvite as createInviteUseCase } from './business/invites/createInvite.js';
import { readInvite as readInviteUseCase } from './business/invites/readInvite.js';
import { deleteMessage as deleteMessageUseCase } from './business/messages/deleteMessage.js';
import { reportMessage as reportMessageUseCase } from './business/messages/reportMessage.js';
import { sendMessage as sendMessageUseCase } from './business/messages/sendMessage.js';
import { moderate as moderateUseCase } from './business/moderation/moderate.js';
import { blockUser as blockUserUseCase } from './business/privateChats/blockUser.js';
import { deletePrivateMessage as deletePrivateMessageUseCase } from './business/privateChats/deletePrivateMessage.js';
import { reportPrivateMessage as reportPrivateMessageUseCase } from './business/privateChats/reportPrivateMessage.js';
import { sendPrivateMessage as sendPrivateMessageUseCase } from './business/privateChats/sendPrivateMessage.js';
import type { Caller } from './domain/caller.js';
import { Refusal } from './domain/refusal.js';

initializeApp();

// The instance limit also caps the bill if somebody floods the functions.
setGlobalOptions({ region: 'europe-west1', maxInstances: 3, memory: '256MiB' });

type Input = Record<string, unknown>;

const callerOf = ({ auth }: CallableRequest): Caller | null =>
    auth ? { uid: auth.uid, isGuest: auth.token.firebase.sign_in_provider === 'anonymous' } : null;

/** Refusals reach the browser with their reason. Anything else becomes an opaque "internal" error. */
const refusalToHttp = (error: unknown): never => {
    if (error instanceof Refusal) throw new HttpsError('failed-precondition', error.reason, { reason: error.reason });

    throw error;
};

const endpoint = <T>(useCase: (caller: Caller | null, input: Input) => Promise<T>) =>
    onCall(request => useCase(callerOf(request), request.data ?? {}).catch(refusalToHttp));

export const saveProfile = endpoint(saveProfileUseCase);

export const deleteAccount = endpoint(deleteAccountUseCase);

export const sendMessage = endpoint(sendMessageUseCase);

export const deleteMessage = endpoint(deleteMessageUseCase);

export const reportMessage = endpoint(reportMessageUseCase);

export const sendPrivateMessage = endpoint(sendPrivateMessageUseCase);

export const deletePrivateMessage = endpoint(deletePrivateMessageUseCase);

export const reportPrivateMessage = endpoint(reportPrivateMessageUseCase);

export const blockUser = endpoint(blockUserUseCase);

export const createInvite = endpoint(createInviteUseCase);

export const readInvite = endpoint(readInviteUseCase);

export const acceptInvite = endpoint(acceptInviteUseCase);

export const moderate = endpoint(moderateUseCase);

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
