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
    echo "/// Made by tools/embed.sh from ui/bar.html. Don't edit."
    echo "namespace float.ui"
    printf '\npub fn bar_text() -> str { r##"'
    cat ui/bar.html
    printf '"## }\n'
    printf '\npub fn menu_text() -> str { r##"'
    cat ui/menu.html
    printf '"## }\n'
} > ui/embedded.blood
