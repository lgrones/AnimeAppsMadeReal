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

export const saveProfile = call<{ name: string }>('saveProfile');

export const deleteAccount = call<Record<string, never>>('deleteAccount');

export const moderate = call<ModerationAction>('moderate');

export const anilistLogin = call<{ code: string }, { token: string; suggestedName: string }>('anilistLogin');
