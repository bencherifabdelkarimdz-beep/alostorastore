// إشعار يصل إلى هاتف التلميذ والمنصة مغلقة (Firebase Cloud Messaging، مجاني).
// هنا جهة المستقبِل: الإذن، وتسجيل الجهاز، وإلغاؤه. الإرسال في push-send.js، والعرض في sw.js.
import { backend, toast } from './core.js';
import { IOS, IN_APP, isInstalled } from './install.js';

const K = 'alo-push', WEEK = 7 * 86400e3;
const get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const set = (o) => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* وضع خفي */ } };
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushOn = () => !!get().on && able() && Notification.permission === 'granted';

// التسجيل في خدمة الإشعارات، ثم حفظ عنوان الجهاز باسم صاحبه
async function register(uid) {
  await navigator.serviceWorker.register('sw.js');
  const token = await backend.deviceToken(await navigator.serviceWorker.ready), old = get();
  await backend.savePush(uid, token);
  if (old.token && old.token !== token) backend.dropPush(old.token).catch(() => {});
  set({ on: 1, uid, token, at: Date.now() });
  return token;
}

export async function enablePush(uid) {
  if (!able()) throw new Error('متصفحك لا يدعم الإشعارات. افتح المنصة في Chrome، أو ثبّتها كتطبيق.');
  const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (p !== 'granted') throw new Error('الإشعارات ممنوعة لهذا الموقع. اسمح بها من إعدادات المتصفح ثم أعد المحاولة.');
  try { return await register(uid); } catch (e) {
    throw new Error(e && e.code === 'permission-denied' ? 'لم تُفتح خدمة الإشعارات بعد. أخبر الأستاذ.' : 'لم يكتمل التفعيل. تأكد من الإنترنت ثم أعد المحاولة.');
  }
}

// عنوان الجهاز قد يتغير مع الوقت، وقد يدخل من الجهاز تلميذ آخر: يُراجع عند كل فتح
export async function refreshPush(uid) {
  const g = get();
  if (!pushOn() || (g.uid === uid && Date.now() - g.at < WEEK)) return;
  try { await register(uid); } catch (e) { /* عند الفتح التالي */ }
}

// بعد الخروج من الحساب لا تصل إشعاراته إلى هذا الجهاز
export async function leavePush(off) {
  const g = get(); if (!g.token) return;
  set({ on: off ? 0 : g.on });
  await Promise.race([backend.dropPush(g.token).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
}

export function pushCard() {
  if (backend.mode === 'demo' || IN_APP || pushOn() || (get().later || 0) > Date.now()) return '';
  const later = '<button class="btn" type="button" style="width:auto;margin:0" data-push="later">لاحقًا</button>';
  const box = (t, s, b) => `<div class="promo pushc"><div><b>🔔 ${t}</b><span>${s}</span></div><div class="pushb">${b}${later}</div></div>`;
  if (IOS && !isInstalled()) return box('لتصلك الإشعارات على الآيفون، ثبّت المنصة أولًا', 'ثم افتحها من أيقونتها واضغط «فعّل الإشعارات».', '<a class="btn pri" style="width:auto;margin:0" href="#/install">طريقة التثبيت</a>');
  if (!able()) return '';
  if (Notification.permission === 'denied') return box('الإشعارات ممنوعة على هذا الجهاز', 'افتح إعدادات الموقع في المتصفح (أو معلومات التطبيق في الهاتف)، واسمح بالإشعارات، ثم أعد فتح المنصة.', '');
  return box('فعّل الإشعارات على هاتفك', 'يصلك القبول والموضوع الجديد والواجب ولو كانت المنصة مغلقة.', '<button class="btn pri" type="button" style="width:auto;margin:0" data-push="on">فعّل الإشعارات</button>');
}
export const pushSwitch = () => (pushOn() ? '<div class="remind"><b>🔔 إشعارات الأستاذ</b><span>مفعّلة: تصلك على هذا الجهاز ولو كانت المنصة مغلقة.</span><button class="btn" type="button" style="width:auto" data-push="off">إيقاف الإشعارات</button></div>' : '');

export function wirePush(root, uid, again) {
  root.querySelectorAll('[data-push]').forEach((b) => b.addEventListener('click', async () => {
    const a = b.dataset.push;
    if (a === 'later') { set({ ...get(), later: Date.now() + WEEK }); return again(); }
    b.disabled = true;
    try {
      if (a === 'on') { await enablePush(uid); toast('فُعّلت الإشعارات على هذا الجهاز ✅', 'ok'); } else { await leavePush(true); toast('أُوقفت الإشعارات على هذا الجهاز'); }
    } catch (e) { toast(e.message, 'err'); }
    again();
  }));
}
