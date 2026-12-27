#!/usr/bin/env bash
# يثبّت نسخة التجربة من تطبيق أندرويد في محاكٍ ويتأكد أنها تفتح المنصة دون انهيار.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p tests/out
APK="$1"; PKG=dz.alostoramath.platform
sudo chmod 666 /dev/kvm
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
IMG="system-images;android-36;google_apis;x86_64"
yes 2>/dev/null | sdkmanager --install "$IMG" emulator platform-tools >/dev/null || true
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >tests/out/emulator.log 2>&1 & E=$!
for _ in $(seq 120); do
  kill -0 $E 2>/dev/null || { cat tests/out/emulator.log; exit 1; }
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 4
done
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb install -r "$APK"
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb logcat -c
shot() { adb exec-out screencap -p > "tests/out/$1.png"; }
adb shell am start -W -n $PKG/.LauncherActivity; sleep 60; shot app-start
# رابط من الموقع يفتح التطبيق، ويجب أن يبقى في نسخة المتجر
adb shell am force-stop $PKG; adb shell am force-stop com.android.chrome
adb shell am start -W -a android.intent.action.VIEW -d "https://bencherifabdelkarimdz-beep.github.io/alostorastore/platform/#/all" -n $PKG/.LauncherActivity; sleep 45; shot app-link
adb logcat -d > tests/out/logcat.txt
adb shell uiautomator dump /sdcard/u.xml >/dev/null && adb pull /sdcard/u.xml tests/out/ui.xml >/dev/null || true
adb shell dumpsys activity activities | grep -m3 -i "ResumedActivity" | tee tests/out/activity.txt || true
adb emu kill || true
! grep -E "FATAL EXCEPTION" -A12 tests/out/logcat.txt | grep -A12 "$PKG"
