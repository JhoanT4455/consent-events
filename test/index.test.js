import test from 'node:test';
import assert from 'node:assert/strict';
import { createTracker, personalData } from '../src/index.js';

const order = { transaction_id: '1001', currency: 'EUR', value: 49, items: [{ item_id: 'a' }] };
function setup(options) {
  const sent = [];
  const rejected = [];
  const tracker = createTracker({ send: (name, data) => sent.push([name, data]), onReject: (name, why) => rejected.push(why), ...options });
  return { ...tracker, sent, rejected };
}

test('nothing leaves before the answer, and the order stays the same after a yes', () => {
  const t = setup();
  t.track('experiment_seen', { experiment: 'sizes', version: 'b' });
  t.track('purchase', order);
  assert.equal(t.sent.length, 0);
  t.setConsent(true);
  assert.deepEqual(t.sent.map(([name]) => name), ['experiment_seen', 'purchase']);
});

test('after a no the waiting events are deleted, and a later yes does not bring them back', () => {
  const t = setup();
  t.track('purchase', order);
  t.setConsent(false);
  t.track('add_to_cart', { currency: 'EUR', value: 49, items: [] });
  t.setConsent(true);
  assert.equal(t.sent.length, 0);
  assert.deepEqual(t.rejected, ['no consent']);
});

test('taking consent back stops the next event', () => {
  const t = setup();
  t.setConsent(true);
  t.setConsent(false);
  t.track('purchase', order);
  assert.equal(t.sent.length, 0);
});

test('one order counts once, two orders count twice', () => {
  const t = setup();
  t.track('purchase', order);
  t.track('purchase', order);
  t.setConsent(true);
  t.track('purchase', order);
  t.track('purchase', { ...order, transaction_id: '1002' });
  assert.equal(t.sent.length, 2);
  assert.deepEqual(t.rejected, ['already sent', 'already sent']);
});

test('a visitor can add the same product twice', () => {
  const t = setup();
  t.setConsent(true);
  const add = { currency: 'EUR', value: 49, items: [{ item_id: 'a' }] };
  t.track('add_to_cart', add);
  t.track('add_to_cart', add);
  assert.equal(t.sent.length, 2);
});

test('incomplete, unknown and badly typed events are rejected with a reason', () => {
  const t = setup();
  t.setConsent(true);
  t.track('purchase', { ...order, currency: '' });
  t.track('purchse', order);
  t.track('toString', order);
  t.track('purchase', { ...order, value: '49' });
  assert.deepEqual(t.rejected, ['missing: currency', 'unknown event', 'unknown event', 'value is not a number']);
  assert.equal(t.sent.length, 0);
});

test('zero is a valid value', () => {
  const t = setup();
  t.setConsent(true);
  t.track('purchase', { ...order, value: 0 });
  assert.equal(t.sent.length, 1);
});

test('personal data is found by name, by content and inside addresses', () => {
  assert.equal(personalData({ user: { Email: 'x' } }), 'user.Email');
  assert.equal(personalData({ page: 'https://shop.test/?u=ana%40mail.com' }), 'page');
  assert.equal(personalData({ items: [{ item_name: 'Shirt 50% off' }] }), null);
  const t = setup();
  t.setConsent(true);
  t.track('purchase', { ...order, email: 'ana@mail.com' });
  assert.deepEqual(t.rejected, ['personal data in email']);
});

test('changing the data after the call does not change the event', () => {
  const t = setup();
  const data = structuredClone(order);
  t.track('purchase', data);
  data.value = 1;
  t.setConsent(true);
  assert.equal(t.sent[0][1].value, 49);
});

test('a failed send can be tried again', () => {
  let fail = true;
  const sent = [];
  const t = createTracker({ send: (name) => { if (fail) throw new Error('offline'); sent.push(name); } });
  t.setConsent(true);
  assert.throws(() => t.track('purchase', order), /offline/);
  fail = false;
  t.track('purchase', order);
  assert.deepEqual(sent, ['purchase']);
});
