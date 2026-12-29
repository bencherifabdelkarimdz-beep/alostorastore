import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packDev, unpackDev, devName, sameDevice, devCode, trusted, devReqs } from '../platform/device.js';
import { packDob, unpackDob } from '../platform/marks.js';

const id = '3f2b8c1a-1111-4222-8333-444455556666';
test('الجهاز وتاريخ الميلاد يُحفظان معا في phone ثم يُفصلان', () => {
  const phone = packDev({ id, name: 'هاتف SM-A155F، Chrome | x' }, packDob('2010-03-10', 'mabc12', '0550'));
  const p = unpackDob(unpackDev({ phone }));
  assert.deepEqual([p.phone, p.dob, p.jc, p.dev.id, p.dev.name], ['0550', '2010-03-10', 'mabc12', id, 'هاتف SM-A155F، Chrome | x']);
  assert.equal(unpackDev({ phone: '0550' }).phone, '0550'); assert.equal(unpackDev(null), null);
  assert.equal(packDev({ id: 'x|y' }, '0550'), '0550');
  assert.doesNotThrow(() => unpackDev({ phone: `dev:${id}:%E0%A4%A|` }));
});
test('ما ثبّته المشرف يغلب ما يكتبه التلميذ', () => {
  assert.equal(unpackDev({ phone: `dev:${id}:x|`, sdev: { id: 'aaaaaaaaaa', name: 'n' } }).dev.id, 'aaaaaaaaaa');
});
test('نوع الجهاز', () => {
  const A = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  assert.equal(devName(A, { model: 'SM-A155F' }), 'هاتف SM-A155F، Chrome'); assert.equal(devName(A), 'هاتف أندرويد، Chrome');
  assert.equal(devName('Mozilla/5.0 (Linux; Android 12; Redmi Note 9 Build/SP1A) Chrome/90 Mobile Safari/537.36'), 'هاتف Redmi Note 9، Chrome');
  assert.equal(devName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1'), 'هاتف آيفون، Safari');
  assert.equal(devName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36 Edg/140.0'), 'حاسوب ويندوز، Edge');
  assert.equal(devName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15', {}, 5), 'آيباد، Safari');
});
test('حسابان من جهاز واحد: من التسجيل أو من الجهاز المرتبط', () => {
  const a = { uid: 'a', dev: { id } }, b = { uid: 'b', deviceId: id }, c = { uid: 'c', deviceId: 'nolocalstorage' }, d = { uid: 'd', deviceId: 'nolocalstorage' }, e = { uid: 'e' };
  const U = [a, b, c, d, e];
  assert.deepEqual(sameDevice(U, a), [b]); assert.deepEqual(sameDevice(U, b), [a]); assert.deepEqual(sameDevice(U, c), []); assert.deepEqual(sameDevice(U, e), []);
});
test('رقم الجهاز، والجهاز المعتمد، وطلبات الأجهزة', () => {
  assert.equal(devCode(id), '3F2B-8C1A'); assert.equal(devCode(''), '');
  assert.equal(trusted({ deviceId: 'a', dev: { id: 'b' } }), 'a'); assert.equal(trusted({ dev: { id: 'b' } }), 'b'); assert.equal(trusted({}), '');
  assert.equal(devReqs([{ type: 'dev:' + id, status: 'new' }, { type: 'dev:' + id, status: 'no' }, { type: 'vip', status: 'new' }]).length, 1);
});
