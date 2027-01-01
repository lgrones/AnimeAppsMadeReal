import { httpsCallable } from 'firebase/functions';
import type { Fairy } from '@domain/fairy';
import type { Invitation } from '@domain/invite';
import { functions } from './client';

const call = <Input, Output = null>(name: string) => {
    const callable = httpsCallable<Input, Output>(functions, name);

    return async (input: Input): Promise<Output> => (await callable(input)).data;
};

export type ModerationAction =
    | { action: 'pause' | 'resume' }
    /** With the text the admin has looked at. */
    | { action: 'keep'; id: string; text: string }
    | { action: 'remove' | 'ban' | 'unban'; id: string };

export const sendMessage = call<{ text: string; fairy: Fairy }, { id: string }>('sendMessage');

export const deleteMessage = call<{ id: string }>('deleteMessage');

export const editMessage = call<{ id: string; text: string }>('editMessage');

export const reportMessage = call<{ id: string; isReported: boolean }>('reportMessage');

export const sendPrivateMessage = call<{ to: string; text: string; fairy: Fairy }, { id: string }>('sendPrivateMessage');

export const deletePrivateMessage = call<{ chat: string; id: string }>('deletePrivateMessage');

export const editPrivateMessage = call<{ chat: string; id: string; text: string }>('editPrivateMessage');

export const reportPrivateMessage = call<{ chat: string; id: string; isReported: boolean }>('reportPrivateMessage');

export const blockUser = call<{ uid: string; isBlocked: boolean }>('blockUser');

export const createInvite = call<{ renew: boolean }, { code: string }>('createInvite');

export const readInvite = call<{ code: string }, Invitation>('readInvite');

export const acceptInvite = call<{ code: string }, { uid: string; name: string }>('acceptInvite');

export const saveProfile = call<{ name: string }>('saveProfile');

export const deleteAccount = call<Record<string, never>>('deleteAccount');

export const saveDevice = call<{ subscription: PushSubscriptionJSON; private: boolean; public: boolean; reports: boolean }>('saveDevice');

export const moderate = call<ModerationAction>('moderate');

export const anilistLogin = call<{ code: string }, { token: string; suggestedName: string }>('anilistLogin');
