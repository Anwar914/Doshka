#!/usr/bin/env bash
# CI: install the release APK without internet, open every tab and check that its text is on screen.
set -e
PKG=com.anwar914.muhandisplus
adb install app/android/app/build/outputs/apk/release/app-release.apk
adb shell svc wifi disable; adb shell svc data disable
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
see() { # wait until the text is on screen
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1 && grep -q "$1" ui.xml && return 0
    sleep 3
  done
  adb exec-out screencap -p > "shot-fail.png"
  echo "::error::not on screen: $1 | $(grep -oE '(text|content-desc)="[^"]+"' ui.xml | head -12 | tr '\n' ' ')"; return 1
}
tab() { # tap a tab by its label (the last match is the tab bar)
  read -r x y < <(python3 - "$1" <<'P'
import re, sys
b = [n for n in re.findall(r'<node [^>]*>', open('ui.xml', encoding='utf8').read()) if re.search(r'(text|content-desc)="%s"' % re.escape(sys.argv[1]), n)][-1]
x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', b).groups()); print((x1 + x2) // 2, (y1 + y2) // 2)
P
)
  adb shell input tap "$x" "$y"
}
see 'كل دوراتك'; adb exec-out screencap -p > shot-home.png
tab 'علم المواد'; see 'من الذرة إلى القطعة'; adb exec-out screencap -p > shot-werkstoff.png
tab 'ثيرمو'; see 'الغاز المثالي'; adb exec-out screencap -p > shot-thermo.png
tab 'مِعيار'; see 'المتوسط أم الوسيط'; adb exec-out screencap -p > shot-miyar.png
adb shell input keyevent BACK; see 'كل دوراتك'
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught"; then echo "::error::crash or script error, see log"; exit 1; fi
echo "::notice::Android: all four tabs and the back button work offline on the emulator"
