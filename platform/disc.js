// الانضباط في المنصة: واجبات لم تُسلّم وغيابات الحصص، وما تؤدي إليه.
// تُحفظ في ملف التلميذ (حقل disc)، ولا يكتبه إلا الأستاذ: قواعد Firestore تسمح للتلميذ بحقول محددة ليس منها disc.
// disc = { hw: { <معرّف الواجب>: { t العنوان, at } }, abs: { <معرّف>: { d التاريخ, s الحصة, j مبرر, at } }, out: { at, why }, clr بداية العد }
export const MAX_HW = 2;  // واجبان لم يُسلّما يؤديان إلى الشطب
export const MAX_ABS = 3; // وأكثر من 3 غيابات غير مبررة

const list = (m, from) => Object.entries(m || {}).map(([id, x]) => ({ id, ...x })).filter((x) => (x.at || 0) > from).sort((a, b) => (b.at || 0) - (a.at || 0));
// due: سبب بلوغ حد الشطب ('hw' أو 'abs')، أو فارغ. الشطب نفسه قرار الأستاذ
export function discOf(u) {
  const d = (u && u.disc) || {}, from = d.clr || 0, hw = list(d.hw, from), abs = list(d.abs, from).sort((a, b) => String(b.d).localeCompare(String(a.d))), un = abs.filter((x) => !x.j).length;
  return { hw, abs, un, due: hw.length >= MAX_HW ? 'hw' : un > MAX_ABS ? 'abs' : '' };
}
export const isOut = (u) => !!(u && u.status === 'blocked' && u.disc && u.disc.out);
export const showDay = (d) => String(d || '').split('-').reverse().join('/');
export const WHY = { hw: 'عدم تسليم واجبين منزليين', abs: 'أكثر من 3 غيابات غير مبررة' };
export const RULE = 'عدم تسليم واجبين منزليين، أو أكثر من 3 غيابات غير مبررة، يؤدي إلى الشطب من المنصة.';

// نص الإنذار حين يصير العدد n
export const hwWarn = (n, title) => `⚠️ إنذار: لم تسلّم الواجب المنزلي «${title}». ` + (n < MAX_HW ? 'إن لم تسلّم واجبًا آخر تُشطب من المنصة.' : 'هذا ثاني واجب لا تسلّمه، فبلغت حد الشطب من المنصة. راجع الأستاذ في أقرب وقت.');
export const absWarn = (n, day) => `⚠️ إنذار غياب: غبت عن حصة يوم ${showDay(day)} دون مبرر. ` + (n > MAX_ABS ? `صار لك ${n} غيابات غير مبررة، فبلغت حد الشطب من المنصة. راجع الأستاذ في أقرب وقت.` : `غياباتك غير المبررة: ${n} من ${MAX_ABS}. ` + (n === MAX_ABS ? 'أي غياب آخر دون مبرر يؤدي إلى شطبك.' : 'إن كان لك مبرر فأخبر به الأستاذ.'));
export const outText = (why) => `⛔ شطبك الأستاذ من منصة الأسطورة. السبب: ${WHY[why] || 'قرار الأستاذ'}.`;
