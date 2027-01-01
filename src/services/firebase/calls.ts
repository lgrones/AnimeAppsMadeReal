import { httpsCallable } from 'firebase/functions';
import type { Fairy } from '@domain/fairy';
import { functions } from './client';

const call = <Input, Output = null>(name: string) => {
    const callable = httpsCallable<Input, Output>(functions, name);

    return async (input: Input): Promise<Output> => (await callable(input)).data;
};

export type ModerationAction =
    | { action: 'pause' | 'resume' }
    | { action: 'keep' | 'remove' | 'ban' | 'unban'; id: string };

export const sendMessage = call<{ text: string; fairy: Fairy }, { id: string }>('sendMessage');

export const deleteMessage = call<{ id: string }>('deleteMessage');

export const reportMessage = call<{ id: string }>('reportMessage');

export const sendPrivateMessage = call<{ to: string; text: string; fairy: Fairy }, { id: string }>('sendPrivateMessage');

export const deletePrivateMessage = call<{ chat: string; id: string }>('deletePrivateMessage');

export const reportPrivateMessage = call<{ chat: string; id: string }>('reportPrivateMessage');

export const blockUser = call<{ uid: string; isBlocked: boolean }>('blockUser');

export const createInvite = call<{ renew: boolean }, { code: string }>('createInvite');

export const readInvite = call<{ code: string }, { name: string; isOwn: boolean }>('readInvite');

export const acceptInvite = call<{ code: string }, { uid: string; name: string }>('acceptInvite');

export const saveProfile = call<{ name: string }>('saveProfile');

export const deleteAccount = call<Record<string, never>>('deleteAccount');

export const saveDevice = call<{ subscription: PushSubscriptionJSON; private: boolean; public: boolean }>('saveDevice');

export const moderate = call<ModerationAction>('moderate');

export const anilistLogin = call<{ code: string }, { token: string; suggestedName: string }>('anilistLogin');
