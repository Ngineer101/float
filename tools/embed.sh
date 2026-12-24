#!/bin/sh
# Blood can't read files into constants, so this turns the browser's own JavaScript into source.
cd "$(dirname "$0")/.." || exit 1
{
    echo "/// Made by tools/embed.sh from the .js files next to it. Don't edit."
    echo "namespace float.js"
    for f in js/*.js; do
        name=$(basename "$f" .js)
        printf '\npub fn %s_text() -> str { r##"' "$name"
        cat "$f"
        printf '"## }\n'
    done
} > js/embedded.blood
