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
shot() { # keep a screenshot and put a small copy in the log, between markers
  adb exec-out screencap -p > "shot-$1.png"
  echo "SHOT $1 $(convert "shot-$1.png" -resize 360x -quality 60 jpg:- | base64 -w0 || true)"
}
FAILED=
bad() { # note a failed page and go on, so that one run shows everything
  FAILED="$FAILED $1"; shot "$1-fail"
  node app/scripts/inspect-android.mjs || true
  adb logcat -d | grep -E "Capacitor/Console|chromium|lowmemory|Renderer" | grep -v nativeloader | tail -15 | cut -c1-300 || true
}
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
  echo "::error::not on screen: $1 | $(grep -oE '(text|content-desc)="[^"]+"' ui.xml | tail -30 | tr '\n' ' ')"; return 1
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
see 'كل دوراتك'; shot home; node app/scripts/inspect-android.mjs || true
page() { if ! tab "$2"; then bad "$1"; return 0; fi; if see "$3"; then shot "$1"; else bad "$1"; adb shell am force-stop $PKG; adb shell am start -W -n $PKG/.MainActivity >/dev/null; see 'كل دوراتك'; fi; }
page werkstoff 'علم المواد' 'من الذرة إلى القطعة'
page thermo 'ثيرمو' 'الغاز المثالي'
page miyar 'مِعيار' 'المتوسط أم الوسيط'
adb shell input keyevent BACK; see 'كل دوراتك'
# A platform from the parts list on the home page, in its frame
for _ in 1 2 3 4 5 6; do
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
  if grep -q 'هندسة التحكم' ui.xml; then break; fi
  adb shell input swipe 540 1700 540 900 600; sleep 2
done
LEN=120 page mizan 'هندسة التحكم' 'كل نظام يبحث عن ميزانه'
adb shell input keyevent BACK; see 'كل دوراتك'
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught|ANR in $PKG"; then echo "::error::crash or script error, see log"; exit 1; fi
[ -z "$FAILED" ] || { echo "::error::pages that failed:$FAILED"; exit 1; }
echo "::notice::Android: all four tabs, a platform page and the back button work offline on the emulator"
