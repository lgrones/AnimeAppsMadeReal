import { useLive } from '@presentation/useLive';
import { Chat } from '@services/firebase';

/** Stands behind the name of an admin, and of nobody else. */
export const AdminBadge = ({ uid }: { uid: string }) => {
    const admins = useLive(Chat.admins);

    return admins.has(uid) ? <span className="admin">Admin</span> : null;
};
