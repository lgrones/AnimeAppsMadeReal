import { PublicList } from '../../domain/publicList.js';
import { Database } from '../../services/database/index.js';
import { removePrivateMessage } from '../privateChats/removePrivateMessage.js';

export const removeMessage = async (id: string) => {
    const privateChat = await Database.read<string>(`privateReports/${id}/chat`);
    if (privateChat) return removePrivateMessage(privateChat, id);

    await Database.write(Object.fromEntries([...PublicList.ALL, 'hidden', 'reports'].map(list => [`${list}/${id}`, null])));
};
