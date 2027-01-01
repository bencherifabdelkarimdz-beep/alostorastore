import test from 'node:test';
import assert from 'node:assert/strict';
import { CODES, parseCode, findByCode, codeLink } from '../platform/rumuz.js';

test('الرمز من الرابط', () => {
  assert.equal(parseCode('#/m/namudhaj-01'), 'namudhaj-01'); assert.equal(parseCode('#/m/12'), '12');
  for (const h of ['', '#/', '#/m/', '#/m/<b>', '#/mine', '#/m/a/b']) assert.equal(parseCode(h), '');
  for (const k of Object.keys(CODES)) assert.equal(parseCode(new URL(codeLink(k)).hash), k);
});
test('الموضوع من رقمه أو من عنوانه، والمفتوح أولا', () => {
  const t = CODES['namudhaj-01'][0], T = [{ id: 'a', title: t, no: 4, locked: true }, { id: 'b', title: t + ' ', no: 4 }, { id: 'c', title: 'آخر', no: 5 }, { id: 'd', title: 'واجب', no: 6, private: true }];
  assert.equal(findByCode('namudhaj-01', T).id, 'b'); assert.equal(findByCode('4', T).id, 'b'); assert.equal(findByCode('5', T).id, 'c');
  for (const x of ['6', '99', 'constructor', 'tamthil']) assert.equal(findByCode(x, T), null);
});
test('لا عنوان واحد لرمزين', () => { const L = Object.values(CODES).flat(); assert.equal(new Set(L).size, L.length); });
