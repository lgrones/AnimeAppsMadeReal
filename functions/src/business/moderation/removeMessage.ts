import { Database } from '../../services/database/index.js';
import { removePrivateMessage } from '../privateChats/removePrivateMessage.js';

export const removeMessage = async (id: string) => {
    const privateChat = await Database.read<string>(`privateReports/${id}/chat`);
    if (privateChat) return removePrivateMessage(privateChat, id);

    await Database.write({ [`messages/${id}`]: null, [`hidden/${id}`]: null, [`reports/${id}`]: null });
};
