import { Database } from '../../services/database/index.js';

export const removeMessage = (id: string) =>
    Database.write({ [`messages/${id}`]: null, [`hidden/${id}`]: null, [`reports/${id}`]: null });
