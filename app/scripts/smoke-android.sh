#!/usr/bin/env bash
# CI: install the release APK without internet, open every tab and check that its text is on screen.
set -e
PKG=com.anwar914.muhandisplus
# The emulator draws without a GPU: let it settle, and keep system pop-ups (launcher etc.) off the screen.
# A freeze of our own app still fails the test, see the check at the end.
adb shell settings put global hide_error_dialogs 1
sleep 45
adb install app/android/app/build/outputs/apk/release/app-release.apk
adb shell svc wifi disable; adb shell svc data disable
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
anr() { # print why Android called the app unresponsive
  adb logcat -d | grep -E "ANR in|ActivityManager: (Reason|Load|  )" | head -20
  timeout 20 adb root >/dev/null; sleep 2
  timeout 20 adb shell 'f=$(ls -t /data/anr/anr_* 2>/dev/null | head -1); [ -z "$f" ] || cat "$f"' </dev/null | grep -A32 '^"main"' | head -40
}
trap 'c=$?; [ $c = 0 ] || anr || true; exit $c' EXIT
sleep 25 # the app alone, before the screen reader below adds load
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky frames:|percentile" | head -6
if adb logcat -d | grep -q "ANR in $PKG"; then echo "::error::unresponsive on its own"; exit 1; fi
echo "no freeze in the first 25 s"
node app/scripts/smoke-android.mjs
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught|ANR in $PKG"; then echo "::error::crash or script error, see log"; exit 1; fi
echo "::notice::Android: all tabs, all six platform pages and the back button work offline on the emulator"
