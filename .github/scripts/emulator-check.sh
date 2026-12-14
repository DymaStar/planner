#!/usr/bin/env bash
# Smoke test of the live wallpaper on an emulator. Usage: emulator-check.sh <out-dir>
set -u
OUT=${1:-shots}; mkdir -p "$OUT"
PKG=io.github.dymastar.planner
adb install -r planner.apk
adb shell svc power stayon true
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard || true
adb shell input keyevent 82 || true
adb logcat -c

shot() { sleep "${2:-4}"; adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
demo() { # name hour month style
  adb shell am start -W -n $PKG/.WallpaperSettingsActivity --ef demo_hour "$2" --ei demo_month "$3" --es demo_style "$4"
  shot "$1" 5
  adb shell am force-stop $PKG
}
demo summer-morning-antique 7.5 7 antique
demo summer-noon-digital 13 6 digital
demo autumn-evening-owl 16.9 10 owl
demo summer-night-owl 23.2 7 owl
demo winter-day-antique 11 1 antique
demo winter-night-digital 21 12 digital
demo spring-day-owl 10 4 owl

# «Мудрість дня» widget, rendered from its RemoteViews in three sizes
adb shell am start -W -n $PKG/.WallpaperSettingsActivity --ez demo_widget true
shot wisdom-widget 4
adb shell am force-stop $PKG
adb shell dumpsys appwidget | grep -i -m3 "WisdomWidgetProvider" || true

# settings screen (normal entry, same as the launcher shortcut / web menu link)
adb shell am start -W -a android.intent.action.VIEW -d planner://wallpaper
shot settings 4
adb shell am force-stop $PKG

# system live-wallpaper preview of our service, then try to press "Set wallpaper"
adb shell am start -W -a android.service.wallpaper.CHANGE_LIVE_WALLPAPER --ecn android.service.wallpaper.extra.LIVE_WALLPAPER_COMPONENT $PKG/.OakWallpaperService
shot system-preview 8
tap_text() { # regex
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1 || return 1
  python3 - "$OUT/ui.xml" "$1" <<'PY' > "$OUT/tap.txt" || return 1
import re, sys, xml.etree.ElementTree as ET
rx = re.compile(sys.argv[2], re.I)
for n in ET.parse(sys.argv[1]).iter('node'):
    if rx.search(n.get('text', '') or '') or rx.search(n.get('content-desc', '') or ''):
        x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
        print((x1 + x2) // 2, (y1 + y2) // 2); sys.exit(0)
sys.exit(1)
PY
  adb shell input tap $(cat "$OUT/tap.txt"); echo "tapped $1"
}
if tap_text '^set wallpaper$|^set$|встановити'; then
  sleep 3; tap_text 'home screen and lock|home and lock|^home screen$' || true
  sleep 4
  adb shell input keyevent KEYCODE_HOME
  shot home 6
fi
adb shell dumpsys wallpaper | grep -i -m3 "planner\|OakWallpaper" > "$OUT/wallpaper-service.txt" || true
cat "$OUT/wallpaper-service.txt"
adb shell dumpsys appwidget | grep -i -m3 "ClockWidgetProvider" > "$OUT/widget-provider.txt" || true
cat "$OUT/widget-provider.txt"
adb shell dumpsys gfxinfo $PKG > "$OUT/gfxinfo.txt" || true

# small previews in the job log (artifacts are not reachable from every review tool)
python3 -m pip install -q pillow >/dev/null 2>&1 || true
python3 - "$OUT" <<'PY' || true
import sys, glob, base64, io, os
from PIL import Image
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    im = Image.open(f).convert('RGB'); im.thumbnail((360, 800))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=72)
    print('SHOTB64', os.path.basename(f)[:-4], base64.b64encode(b.getvalue()).decode())
PY
adb logcat -d > "$OUT/logcat.txt"
if grep -B2 -A25 "FATAL EXCEPTION" "$OUT/logcat.txt" | grep -q "$PKG"; then
  echo "::error::crash of $PKG"; grep -A30 "FATAL EXCEPTION" "$OUT/logcat.txt"; exit 1
fi
echo OK
