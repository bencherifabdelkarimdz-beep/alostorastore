"use strict";
(() => {
  const button = document.getElementById("download-pos");
  const status = document.getElementById("download-status");
  if (!button || !status) return;
  const bytes = 21705076;
  const hash = "f9ad5f58867080b0da797167e138a515e1d89e4d2a0add4a74ab1384260a8072";
  const fileName = "ALOSTORA_SMART_POS_RC1_1_Setup.exe";
  const manifest = {size: 7200000, count: 4};
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    let url;
    try {
      if (!globalThis.crypto?.subtle) throw new Error("متصفح حديث باتصال HTTPS مطلوب للتحقق من الملف.");
      const assembled = new Uint8Array(bytes);
      let progress = 0;
      for (let i = 0; i < manifest.count; i++) {
        const offset = i * manifest.size;
        const part = String(i).padStart(3, "0");
        status.textContent = "جاري تحميل المثبّت: " + Math.round(progress / bytes * 100) + "%";
        const response = await fetch("pos/rc11-install/part-" + part + ".bin", {cache: "force-cache"});
        if (!response.ok) throw new Error("تعذّر تنزيل جزء من المثبّت. أعد المحاولة.");
        const payload = new Uint8Array(await response.arrayBuffer());
        if (payload.length !== Math.min(manifest.size, bytes - offset)) throw new Error("حجم ملف غير مطابق. أعد المحاولة.");
        assembled.set(payload,offset);
        progress += payload.length;
      }
      if (progress !== bytes || assembled[0] !== 77 || assembled[1] !== 90) throw new Error("ملف التثبيت غير مطابق.");
      status.textContent = "جاري التحقق من سلامة الملف…";
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",assembled)), x=>x.toString(16).padStart(2,"0")).join("");
      if (digest !== hash) throw new Error("فشل التحقق من البصمة؛ لم يُحفظ الملف.");
      url = URL.createObjectURL(new Blob([assembled],{type:"application/octet-stream"}));
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent = "تم التحقق من سلامة الملف. راجع نافذة التحميل لحفظ المثبّت.";
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      status.textContent = "لم يكتمل التحميل: " + error.message;
    } finally {button.disabled = false;}
  });
})();
