import { afterEach, expect, test, vi } from 'vitest';
import { addressOfPlace } from '../../src/presentation/components/messenger/usePlace';

afterEach(() => vi.unstubAllGlobals());

test.each([
    ['the ideas', { view: { place: { kind: 'ideas' }, hasParent: true } }, '/#chat=ideas'],
    ['the public chat', { view: { place: { kind: 'public' }, hasParent: false } }, '/'],
    ['a main screen', { view: { place: { kind: 'tab', tab: 'you' }, hasParent: false } }, '/'],
    ['a fresh visit', null, '/'],
])('a login that began in %s comes back to the right room', (_, state, address) => {
    vi.stubGlobal('history', { state });

    expect(addressOfPlace()).toBe(address);
});
