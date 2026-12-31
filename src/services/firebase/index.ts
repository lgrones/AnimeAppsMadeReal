import './emulatorSocket';
import { deleteMessage, moderate, reportMessage, saveProfile, sendMessage } from './calls';
import {
    deleteOwnAccount, finishAnilistLogin, hasAnilistLogin, loginAsTestUser, loginWithGoogle, logout, startAnilistLogin, suggestedName,
} from './login';
import { loadOlderMessages, messageFeed } from './messages';
import { bans, isPaused, reportedMessages } from './moderation';
import { onlineCount } from './presence';
import { session } from './session';

export const Chat = { feed: messageFeed, loadOlder: loadOlderMessages, onlineCount, sendMessage, deleteMessage, reportMessage };

export const Account = {
    session, hasAnilistLogin, loginWithGoogle, startAnilistLogin, finishAnilistLogin, loginAsTestUser, suggestedName, logout,
    saveProfile, remove: deleteOwnAccount,
};

export const Moderation = { reportedMessages, bans, isPaused, run: moderate };

export type { ModerationAction } from './calls';
export type { Live } from './live';
export type { ReportedMessage } from './moderation';
