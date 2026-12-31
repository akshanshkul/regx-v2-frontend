import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from './pageFirst.js';

const setup = (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const queue = createQueue({ quiet: 400, longest: 8000 });
    const sent = [];
    const ask = (name) => queue.turn().then(() => sent.push(name));
    const pass = async (ms) => { t.mock.timers.tick(ms); await new Promise((done) => setImmediate(done)); };

    return { queue, sent, ask, pass };
};

test('background requests wait for a page that asks a moment later', async (t) => {
    const { queue, sent, ask, pass } = setup(t);

    ask('badge');
    ask('balance');
    await pass(300);
    queue.started();
    await pass(2000);
    assert.deepEqual(sent, []);

    queue.finished();
    await pass(399);
    assert.deepEqual(sent, []);
    await pass(1);
    assert.deepEqual(sent, ['badge', 'balance']);
});

test('a second page request in a row keeps them waiting', async (t) => {
    const { queue, sent, ask, pass } = setup(t);

    queue.started();
    ask('badge');
    queue.finished();
    await pass(200);
    queue.started();
    await pass(1000);
    assert.deepEqual(sent, []);
    queue.finished();
    await pass(400);
    assert.deepEqual(sent, ['badge']);
});

test('nothing waits longer than the limit, and an idle page barely waits', async (t) => {
    const { queue, sent, ask, pass } = setup(t);

    ask('idle');
    await pass(400);
    assert.deepEqual(sent, ['idle']);

    queue.started();
    ask('stuck');
    await pass(7999);
    assert.deepEqual(sent, ['idle']);
    await pass(1);
    assert.deepEqual(sent, ['idle', 'stuck']);
});
