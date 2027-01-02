import './emulatorSocket';
import { admins } from './admins';
import { acceptInvite, blockUser, createInvite, moderate, readInvite, saveProfile } from './calls';
import { inbox, markRead, mute } from './inbox';
import {
    anilistLoginStart, deleteOwnAccount, finishAnilistLogin, hasAnilistLogin, hasGoogleLogin, loginAsTestUser, loginWithGoogle, logout, startAnilistLogin, suggestedName,
} from './login';
import { bans, isPaused, reportedMessages } from './moderation';
import { clearNotifications, isAllowed, isBlocked, isSupported, saveTopics, topics } from './notifications';
import { isConnected, onlineUsers } from './presence';
import { ideasRoom, privateRoom, publicRoom } from './rooms';
import { session } from './session';

export const Chat = { publicRoom, ideasRoom, privateRoom, inbox, markRead, mute, blockUser, onlineUsers, isConnected, admins };

export const Invites = { create: createInvite, read: readInvite, accept: acceptInvite };

export const Account = {
    session, hasAnilistLogin, hasGoogleLogin, loginWithGoogle, startAnilistLogin, anilistLoginStart, finishAnilistLogin, loginAsTestUser, suggestedName, logout,
    saveProfile, remove: deleteOwnAccount,
};

export const Notifications = { isSupported, isAllowed, isBlocked, topics, save: saveTopics, clear: clearNotifications };

export const Moderation = { reportedMessages, bans, isPaused, run: moderate };

export type { ModerationAction } from './calls';
export type { Live } from '../live';
export type { ReportedMessage } from './moderation';
export type { Topics } from './notifications';
export type { Room } from './rooms';
