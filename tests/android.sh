#!/usr/bin/env bash
# Chrome داخل محاكي أندرويد.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p tests/out
sudo chmod 666 /dev/kvm
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME" # المجلد نفسه لمن ينشئ الجهاز ولمن يشغّله
IMG="system-images;android-34;google_apis;x86_64"
yes 2>/dev/null | sdkmanager --install "$IMG" emulator platform-tools >/dev/null || true
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >tests/out/emulator.log 2>&1 & E=$!
for _ in $(seq 120); do
  kill -0 $E 2>/dev/null || { cat tests/out/emulator.log; exit 1; }
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 4
done
[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || { tail -40 tests/out/emulator.log; exit 1; }
# الهاتف يصل إلى الخادم كأنه localhost، وهو شرط عمل المنصة دون إنترنت
adb reverse tcp:8124 tcp:8124
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell dumpsys package com.android.chrome | grep -m1 versionName || true
node tests/wait-report.js & P=$!
rm -f tests/out/opened
# قد يضيع أول فتح لأن النظام ما زال يُقلع، فنعيده فقط إذا لم تصل الصفحة
for _ in 1 2 3 4; do
  adb shell am start -a android.intent.action.VIEW -d "http://localhost:8124/alostorastore/platform/?ci=offline#/" com.android.chrome || true
  for _ in $(seq 20); do [ -f tests/out/opened ] && break 2; sleep 2; done
  adb exec-out screencap -p > tests/out/android-start.png || true
  adb shell am force-stop com.android.chrome || true
done
R=0; wait $P || R=$?
adb exec-out screencap -p > tests/out/android.png || true
adb emu kill || true
exit $R
