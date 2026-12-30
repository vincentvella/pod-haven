#!/bin/bash
# Takes the App Store screenshots from a finished screenshot build:
#   launchbay build --platform ios --simulator --profile screenshots
#   scripts/screenshots.sh path/to/Podpocket.app captures-folder simulator-id...
#   bun scripts/frame-screenshots.ts captures-folder output-folder
# Not `launchbay screenshots`: it looks for the development bundle id, and can't do the iPhone 17 Pro size.
set -euo pipefail
app=$1 out=$2; shift 2
id=com.vellapps.podpocket
mkdir -p "$out"

capture() {
  local device=$1 route n=0 name look
  xcrun simctl bootstatus "$device" -b >/dev/null
  look=$(xcrun simctl ui "$device" appearance)
  name=$(xcrun simctl list devices -j | /usr/bin/python3 -c "import json,sys; print(next(d['name'] for l in json.load(sys.stdin)['devices'].values() for d in l if d['udid']=='$device'))")
  mkdir -p "$out/$name"
  xcrun simctl ui "$device" appearance light
  xcrun simctl status_bar "$device" override --time 9:41 --batteryState discharging --batteryLevel 100 --wifiBars 3 --cellularBars 4
  xcrun simctl install "$device" "$app"
  for route in /your-queue /player "/history?tab=Bookmarks" /home /podcast/1; do
    n=$((n + 1))
    xcrun simctl terminate "$device" $id 2>/dev/null || true
    xcrun simctl launch "$device" $id -route "$route" >/dev/null
    sleep 8
    xcrun simctl io "$device" screenshot --type=jpeg "$out/$name/$n.jpg" 2>/dev/null
  done
  xcrun simctl terminate "$device" $id
  xcrun simctl status_bar "$device" clear
  xcrun simctl ui "$device" appearance "$look"
}

pids=()
for device in "$@"; do capture "$device" & pids+=($!); done
for pid in "${pids[@]}"; do wait "$pid"; done
