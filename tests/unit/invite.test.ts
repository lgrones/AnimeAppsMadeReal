import { expect, test } from 'vitest';
import { Invite } from '@domain/invite';
import { Invite as ServerInvite } from '../../functions/src/domain/invite';

test('every code the server creates works as link, as code and when typed carelessly', () => {
    for (let i = 0; i < 200; i += 1) {
        const code = ServerInvite.createCode();

        expect(ServerInvite.isCode(code)).toBe(true);

        for (const text of [code, Invite.format(code), ` ${Invite.format(code).toLowerCase()} `, Invite.link('https://www.aniapps.dev', code)]) {
            expect(Invite.parse(text), text).toBe(code);
        }

        expect(Invite.fromHash(new URL(Invite.link('https://www.aniapps.dev', code)).hash)).toBe(code);
    }
});

test('anything else is no code', () => {
    for (const text of ['', 'ABCD', 'ABCD-234', 'ABCD-23456', 'ABCD-234O', '../admins', 'https://www.aniapps.dev/']) expect(Invite.parse(text), text).toBeNull();

    expect(Invite.fromHash('#something')).toBeNull();
    expect(ServerInvite.isCode('ABCD/234')).toBe(false);
    expect(ServerInvite.isCode(['ABCD2345'])).toBe(false);
});
