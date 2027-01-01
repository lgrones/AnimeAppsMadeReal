import './emulatorSocket';
import { acceptInvite, blockUser, createInvite, moderate, readInvite, saveProfile } from './calls';
import { inbox, markRead } from './inbox';
import {
    deleteOwnAccount, finishAnilistLogin, hasAnilistLogin, loginAsTestUser, loginWithGoogle, logout, startAnilistLogin, suggestedName,
} from './login';
import { bans, isPaused, reportedMessages } from './moderation';
import { clearNotifications, isBlocked, isSupported, loadTopics, saveTopics } from './notifications';
import { onlineUsers } from './presence';
import { privateRoom, publicRoom } from './rooms';
import { session } from './session';

export const Chat = { publicRoom, privateRoom, inbox, markRead, blockUser, onlineUsers };

export const Invites = { create: createInvite, read: readInvite, accept: acceptInvite };

export const Account = {
    session, hasAnilistLogin, loginWithGoogle, startAnilistLogin, finishAnilistLogin, loginAsTestUser, suggestedName, logout,
    saveProfile, remove: deleteOwnAccount,
};

export const Notifications = { isSupported, isBlocked, load: loadTopics, save: saveTopics, clear: clearNotifications };

export const Moderation = { reportedMessages, bans, isPaused, run: moderate };

export type { ModerationAction } from './calls';
export type { Live } from '../live';
export type { ReportedMessage } from './moderation';
export type { Topics } from './notifications';
export type { Room } from './rooms';
