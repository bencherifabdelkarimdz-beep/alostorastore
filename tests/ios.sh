#!/usr/bin/env bash
# Safari الحقيقي داخل محاكي آيفون.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p tests/out
ID=$(xcrun simctl list devices available -j | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const L=Object.entries(JSON.parse(s).devices).filter(([k,v])=>/iOS/.test(k)&&v.some(x=>/^iPhone/.test(x.name))).sort(([a],[b])=>a.localeCompare(b,"en",{numeric:true}));const [k,v]=L.pop();const d=v.find(x=>/^iPhone/.test(x.name));console.error(k,d.name);console.log(d.udid)})')
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b
node tests/wait-report.js & P=$!
sleep 2
for _ in 1 2 3; do xcrun simctl openurl "$ID" "http://localhost:8124/alostorastore/platform/?ci=offline#/" && break; sleep 10; done
R=0; wait $P || R=$?
xcrun simctl io "$ID" screenshot tests/out/iphone.png || true
exit $R
