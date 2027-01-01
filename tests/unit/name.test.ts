import { expect, test } from 'vitest';
import { Name } from '../../functions/src/domain/name';

test.each([
    'Admin', 'Alzariel • Admin', '4dm1n', '@dmin', 'adm!n', 'A d m i n', 'a.d.m.i.n', 'ADMİN', 'Аdmin', 'аԁmіn', 'ａｄｍｉｎ', 'adrnin', 'Administrator', 'Админ', 'Moderator', 'Fuu [MOD]', 'mod', 'AniApps', 'An1Apps Team', 'Official Fuu', 'Support', 'Guest', 'guest!', '管理人', '公式', 'モデレーター',
])('reserves %s', name => expect(Name.isReserved(name)).toBe(true));

test.each([
    'Fuu', 'Alzariel', 'Modesta', 'Commodore', 'Badminton Fan', 'Guesty', 'Adam', 'Adrian', 'Supporter', 'Falstaff', 'Norn', '友奈', 'モモ', '(•̀ᴗ•́)و', '🌸',
])('leaves %s to everybody', name => expect(Name.isReserved(name)).toBe(false));

test.each([
    ['Alzariel', 'alzariel'], ['Alzariel', 'AIzarieI'], ['Alzariel', 'A1zariel'], ['Alzariel', 'Аlzаriеl'], ['Alzariel', 'Álzàriel'], ['Alzariel', 'A l z a r i e l'], ['Alzariel', 'Alzariel!'], ['Alzariel', '★Alzariel★'], ['Fuu', 'Ｆｕｕ'],
])('%s and %s look alike', (a, b) => expect(Name.keyOf(a)).toBe(Name.keyOf(b)));

test.each([
    ['Fuu', 'Fuuka'], ['Togo', 'Togo 2'], ['か', 'が'], ['友奈', '夏凛'], ['🌸', '🌻'], ['(^_^)', '(>_<)'],
])('%s and %s are different names', (a, b) => expect(Name.keyOf(a)).not.toBe(Name.keyOf(b)));

test('keys suit the database', () => {
    for (const name of ['a.b#c$d[e]/f', '(^_^)', '🌸', '友奈']) expect(Name.keyOf(name)).toMatch(/^[\w-]+$/);
});
