# The trial itself: a window, a mouse, keys, and pictures of all that in the log.
(cd try && python3 -m http.server 8091 > /dev/null 2>&1) &
CMD=0x100000; SHIFT=0x20000; OPT=0x80000; CTRL=0x40000
export PATH=$HOME/.blood/bin:$PATH; blood build float.tools.cage.main -o cage > /dev/null && ./cage
time ./float --list-fonts > fonts.txt; wc fonts.txt; cut -d'|' -f1-7 fonts.txt | head -12; sed -n '/^O$/,$p' fonts.txt | head -40; which fc-list || echo "no fontconfig"
cat > try/g.html <<'END'
<title>glyphs</title><meta charset=utf-8><p style="font:20px system-ui">System: Hello ↻ ☆ ★ ← → ✓ ⌘ <b>bold</b> <i>slanted</i></p><p style="font:20px serif">Serif 中文 日本語 한국어 العربية हिन्दी ไทย עברית Ελληνικά</p><p style="font:20px monospace">Mono 0123</p><p style="font:20px 'Helvetica Neue'">Helvetica Neue 😀 🎉 👩‍👩‍👧 ❤️</p><p style="font:20px Georgia">Georgia <b>bold</b></p>
END
./float --size 900x600 http://localhost:8091/k.html > out.txt 2>&1 & F=$!
sleep 6
./act win all 0.png shot 1.png
./act click 60 135 wait 0.3 type "hello wide world" key 14 $OPT key 14 0 wait 0.3 key 123 $OPT type "X" key 123 $CMD type "Y" wait 0.5 shot 2.png
./act key 0 $CMD key 8 $CMD wait 0.4 key 124 $CMD key 9 $CMD wait 0.7 shot 3.png
pbpaste; echo " <- copied"
./act click 500 400 wait 0.2 scroll -300 wait 0.1 scroll -300 wait 0.7 shot 4.png
./act pull 899 627 150 80 wait 1.5 win shot 5.png
./act key 17 $CMD wait 1 type "localhost:8091/g.html" key 36 0 wait 2 shot 6.png
./act key 16 $CMD wait 1.5 shot 7.png
./act key 48 $CTRL wait 0.7 key 33 $CMD wait 0.7 click 880 17 wait 0.7 shot 8.png key 53 0
ps axo pid,ppid,rss,command | grep "[.]/float\|/float -" | cut -c1-150
kill -0 $F && echo "still runs"
./act key 12 $CMD wait 2
kill -0 $F 2>/dev/null && echo "DOES NOT QUIT" || { wait $F; echo "quit: $?"; }
cat out.txt
security delete-generic-password -l "Float: key to cookies and passwords" > /dev/null 2>&1; rm -rf ~/.local/share/float ~/.local/share/float-keys; bash tools/app.sh && open -a "$PWD/Float.app" && sleep 5 && ./act win all 9.png && open -a "$PWD/Float.app" https://en.wikipedia.org/wiki/Web_browser && sleep 9 && ./act shot 10.png
codesign -dv Float.app 2>&1 | grep -i "ident\|sign"
ps axo pid,ppid,rss,command | grep "Float.app/" | grep -v grep | cut -c1-150
osascript -e 'tell application "Float" to quit' ; sleep 3; pgrep -fl Float.app || echo "app quit"
for i in 0 1 2 3 4 5 6 7 8 9 10; do [ -f $i.png ] && sips -s format jpeg -s formatOptions 45 --resampleWidth 1000 $i.png --out $i.jpg > /dev/null 2>&1 && base64 -i $i.jpg | fold -w 900 | sed "s/^/IMG$i /"; done
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | head
python3 tools/window.py ./float || echo "WINDOW TEST FAILED"
