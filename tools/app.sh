#!/usr/bin/env bash
# Puts a built Float into an application for macOS.
#
# usage: tools/app.sh [<the program> [<the application>]]
#
# Without anything given, `float` becomes `Float.app`. It is signed for this Mac alone.
set -euo pipefail
program=${1:-float} app=${2:-Float.app}
[ "$(uname)" = Darwin ] || { echo "That works on macOS only."; exit 1; }
[ -x "$program" ] || { echo "There is no $program. Build it first: blood build -o float"; exit 1; }
[ ! -e "$app" ] || [ -x "$app/Contents/MacOS/float" ] || { echo "$app is something else; it stays as it is."; exit 1; }
mkdir -p "$app/Contents/MacOS"
# One that runs keeps the file it has.
cp "$program" "$app/Contents/MacOS/float.new"
mv -f "$app/Contents/MacOS/float.new" "$app/Contents/MacOS/float"
cat > "$app/Contents/Info.plist" << 'END'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Float</string>
  <key>CFBundleIdentifier</key><string>com.github.ngineer101.float</string>
  <key>CFBundleExecutable</key><string>float</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>Web address</string>
    <key>CFBundleURLSchemes</key><array><string>http</string><string>https</string></array>
  </dict></array>
</dict></plist>
END
codesign --force --sign - "$app"
echo "$app is ready."
