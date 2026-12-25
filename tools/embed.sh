#!/bin/sh
# Blood can't read files into constants, so this turns the browser's own JavaScript into source.
cd "$(dirname "$0")/.." || exit 1
{
    echo "/// Made by tools/embed.sh from js/*.js and web/*.js. Don't edit."
    echo "namespace float.js"
    for f in js/*.js web/*.js; do
        name=$(basename "$f" .js)
        printf '\npub fn %s_text() -> str { r##"' "$name"
        cat "$f"
        printf '"## }\n'
    done
} > js/embedded.blood
{
    echo "/// Made by tools/embed.sh from ui/*.html. Don't edit."
    echo "namespace float.ui"
    for f in ui/*.html; do
        printf '\npub fn %s_text() -> str { r##"' "$(basename "$f" .html)"
        cat "$f"
        printf '"## }\n'
    done
} > ui/embedded.blood
