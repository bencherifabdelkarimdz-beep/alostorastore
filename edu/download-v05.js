"use strict";
(() => {
 const defs = {
 x64:{size:23404207,parts:4,hash:"264c3265b4d84e92d5e86e1cda809193435b9d3e15420d270915d3127b15a2e9",filename:"ALOSTORA_EDU_PRO_V05_Trial_Pilot_x64_Setup.exe"},
 x86:{size:20752950,parts:3,hash:"51700a720e53254b8933603fa22e4a6ab1fe14face517c973c14733c3d3daa55",filename:"ALOSTORA_EDU_PRO_V05_Trial_Pilot_x86_Setup.exe"}
 };
 const partSize=7200000;
 for (const button of document.querySelectorAll(".js-edu-download")) {
  const a=button.dataset.arch,d=defs[a],status=document.getElementById("status-"+a),bar=document.getElementById("progress-"+a);
  if(!d||!status||!bar)continue;
  button.addEventListener("click",async()=>{
   if(button.disabled)return;button.disabled=true;bar.hidden=false;bar.value=0;
   let url;const controller=new AbortController();
   const bytesPerPart=new Array(d.parts).fill(0),result=new Uint8Array(d.size);
   const tick=()=>{const pct=Math.min(100,Math.floor(bytesPerPart.reduce((x,y)=>x+y,0)*100/d.size));bar.value=pct;status.textContent="جاري تحميل المثبّت: "+pct+"%";};
   async function part(i){
    const size=Math.min(partSize,d.size-i*partSize),path="edu/v05-install/"+a+"/part-"+String(i).padStart(3,"0")+".bin";
    for(let attempt=0;attempt<2;attempt++){
      bytesPerPart[i]=0;tick();
      try{
       const res=await fetch(path,{cache:attempt===0?"force-cache":"reload",signal:controller.signal});
       if(!res.ok)throw new Error("تعذّر تنزيل الجزء "+(i+1));
       if(res.body?.getReader){
        const reader=res.body.getReader();let n=0;
        for(;;){const {value,done}=await reader.read();if(done)break;if(n+value.length>size){await reader.cancel();throw new Error("حجم جزء غير صحيح");}result.set(value,i*partSize+n);n+=value.length;bytesPerPart[i]=n;tick();}
        if(n!==size)throw new Error("حجم جزء غير مطابق");
       }else{const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length!==size)throw new Error("حجم جزء غير مطابق");result.set(bytes,i*partSize);bytesPerPart[i]=size;tick();}
       return;
      }catch(e){if(controller.signal.aborted||attempt===1)throw e;}
    }
   }
   try{
    if(!globalThis.crypto?.subtle)throw new Error("استخدم متصفحًا حديثًا واتصال HTTPS للتحقق من المثبّت.");
    // Download up to four segments concurrently; no development tools required.
    await Promise.all(Array.from({length:d.parts},(_,i)=>part(i)));
    if(bytesPerPart.reduce((x,y)=>x+y,0)!==d.size||result[0]!==77||result[1]!==90)throw new Error("ملف التثبيت غير مطابق.");
    status.textContent="جاري التحقق من سلامة الملف…";
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",result)),b=>b.toString(16).padStart(2,"0")).join("");
    if(hash!==d.hash)throw new Error("فشل التحقق من البصمة. لم يُحفظ الملف.");
    url=URL.createObjectURL(new Blob([result],{type:"application/octet-stream"}));const link=document.createElement("a");link.href=url;link.download=d.filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent="تم التحقق من سلامة الملف. راجع التنزيلات وافتح المثبّت.";bar.value=100;
   }catch(e){controller.abort();if(url)URL.revokeObjectURL(url);status.textContent="لم يكتمل التحميل: "+e.message+" — أعد المحاولة.";bar.value=0;}finally{button.disabled=false;}
  });
 }
})();