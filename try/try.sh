cat > try/g.html <<'END'
<title>glyphs</title><meta charset=utf-8><p style="font:20px system-ui">System: Hello ↻ ☆ ★ ← → ✓ ⌘ <b>bold</b> <i>slanted</i></p><p style="font:20px serif">Serif 中文 日本語 한국어 العربية हिन्दी ไทย עברית Ελληνικά</p><p style="font:20px monospace">Mono 0123</p><p style="font:20px 'Helvetica Neue'">Helvetica Neue 😀 🎉 👩‍👩‍👧 ❤️</p><p style="font:20px Georgia">Georgia <b>bold</b></p>
END
for w in "plain" "中文" "日本語" "한국어" "हिन्दी" "ไทย" "😀" "☆"; do echo "<meta charset=utf-8><p>$w" > try/w.html; echo "$w"; ( time ./float --png w.png try/w.html ) 2>&1 | grep real; done
( time ./float --png 0.png try/g.html ) 2>&1 | grep real
./float --list-fonts | grep -c . ; ls -laL /System/Library/Fonts/*.tt* | awk '{print $5,$9,$10,$11}' | sort -rn | head -8
(cd try && python3 -m http.server 8091 > /dev/null 2>&1) &
clang -framework AppKit -framework ApplicationServices try/act.m -o act
./float --size 900x600 http://localhost:8091/g.html > out.txt 2>&1 & F=$!
sleep 4; ./act shot 1.png; P=$(pgrep -f page-process | head -1); sample $P 1 -mayDie 2>/dev/null | sed -n '/Call graph/,/Total number/p' | head -40 | cut -c1-150
sleep 1; ./act shot 2.png; sleep 5; ./act shot 3.png; ./act key 15 0x100000 wait 1 shot 4.png wait 2 shot 5.png key 12 0x100000
cat out.txt
for i in 0 1 2 3 4 5; do [ -f $i.png ] && sips -s format jpeg -s formatOptions 45 --resampleWidth 1000 $i.png --out $i.jpg > /dev/null 2>&1 && base64 -i $i.jpg | fold -w 900 | sed "s/^/IMG$i /"; done
