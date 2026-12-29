// الحسابات المكررة: من سجّل من جهاز واحد، أو بالاسم نفسه. من سمح الأستاذ بهما (أخوان مثلا) لا يعودان إلى القائمة
import { sameDevice, allowed } from './device.js';
import { nameKey } from './xlsx.js';

const sameName = (users, u) => { const k = nameKey(u.name || ''); return k.includes(' ') ? users.filter((x) => x.uid !== u.uid && !allowed(x, u) && nameKey(x.name || '') === k) : []; };
// مجموعات متصلة من الحسابات غير المرفوضة، الأقدم أولا: { users, device, name }
export function twinGroups(all) {
  const U = all.filter((u) => u.status !== 'blocked').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)), seen = new Set(), out = [];
  for (const u of U) {
    if (seen.has(u.uid)) continue;
    const g = { users: [], device: false, name: false }, todo = [u]; seen.add(u.uid);
    while (todo.length) {
      const x = todo.shift(), D = sameDevice(U, x), N = sameName(U, x); g.users.push(x);
      if (D.length) g.device = true; if (N.length) g.name = true;
      for (const y of [...D, ...N]) if (!seen.has(y.uid)) { seen.add(y.uid); todo.push(y); }
    }
    if (g.users.length > 1) { g.users.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); out.push(g); }
  }
  // جهاز واحد واسم واحد أقوى دليل
  return out.sort((a, b) => (b.device + b.name) - (a.device + a.name) || b.device - a.device);
}
