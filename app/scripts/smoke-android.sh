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
  adb root >/dev/null; sleep 2
  adb shell 'cat $(ls -t /data/anr/anr_* | head -1)' | grep -A32 '^"main"' | head -40
}
trap 'c=$?; [ $c = 0 ] || anr; exit $c' EXIT
sleep 25 # the app alone, before the screen reader below adds load
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky frames:|percentile" | head -6
if adb logcat -d | grep -q "ANR in $PKG"; then echo "::error::unresponsive on its own"; exit 1; fi
echo "no freeze in the first 25 s"
see() { # wait until the text is on screen
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1 && grep -q "$1" ui.xml && return 0
    if grep -q "isn't responding\|isn&apos;t responding" ui.xml; then
      grep -q "مهندس" ui.xml && { echo "::error::our app froze"; return 1; }
      echo "closing a system pop-up: $(grep -oE 'text="[^"]*responding"' ui.xml)"
      tab 'Wait'
    fi
    sleep 3
  done
  adb exec-out screencap -p > "shot-fail.png"
  echo "::error::not on screen: $1 | $(grep -oE '(text|content-desc)="[^"]+"' ui.xml | head -12 | tr '\n' ' ')"; return 1
}
tab() { # tap a tab by its label (the lowest match on screen is the tab bar)
  python3 - "$1" > tap.txt <<'P'
import re, sys
nodes = []
for n in re.findall(r'<node [^>]*>', open('ui.xml', encoding='utf8').read()):
    label = ' '.join(re.findall(r' (?:text|content-desc)="([^"]*)"', n)).strip()
    box = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n)[1])))
    if label: nodes.append((box, label))
hits = [n for n in nodes if sys.argv[1] in n[1] and len(n[1]) < int(__import__('os').environ.get('LEN', 30))]
if not hits:
    print('::error::no tab', sys.argv[1], '| lowest on screen:', sorted(nodes, key=lambda n: -n[0][3])[:12], file=sys.stderr); sys.exit(1)
(x1, y1, x2, y2), _ = max(hits, key=lambda n: n[0][1])
print((x1 + x2) // 2, (y1 + y2) // 2)
P
  echo "tab $1 at $(cat tap.txt)"
  adb shell input tap $(cat tap.txt)
}
see 'كل دوراتك'; adb exec-out screencap -p > shot-home.png
tab 'علم المواد'; see 'من الذرة إلى القطعة'; adb exec-out screencap -p > shot-werkstoff.png
tab 'ثيرمو'; see 'الغاز المثالي'; adb exec-out screencap -p > shot-thermo.png
tab 'مِعيار'; see 'المتوسط أم الوسيط'; adb exec-out screencap -p > shot-miyar.png
adb shell input keyevent BACK; see 'كل دوراتك'
# A platform from the parts list on the home page, in its frame
for _ in 1 2 3 4 5 6; do
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
  grep -q 'text="ميزان' ui.xml || grep -q 'هندسة التحكم' ui.xml && break
  adb shell input swipe 540 1700 540 900 600; sleep 2
done
LEN=120 tab 'هندسة التحكم'; see 'كل نظام يبحث عن ميزانه'
adb shell input keyevent BACK; see 'كل دوراتك'
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught|ANR in $PKG"; then echo "::error::crash or script error, see log"; exit 1; fi
echo "::notice::Android: all four tabs, a platform page and the back button work offline on the emulator"
