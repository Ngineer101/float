#!/usr/bin/env bash
# Makes the two keys that updates are signed with, and writes their public halves into net/keys.blood.
#
# usage: tools/keys.sh <folder for the secret halves, outside of this repository>
#
# Whoever has release.pem can put any program in the place of everybody's Float. Keep a copy where
# no computer reaches it, such as on a stick in a drawer.
set -euo pipefail
[ $# = 1 ] || { sed -n '2,8s/^# \{0,1\}//p' "$0"; exit 2; }
here=$(cd "$(dirname "$0")/.." && pwd)
umask 077
mkdir -p "$1"
dir=$(cd "$1" && pwd)
case "$dir/" in "$here"/*) echo "That folder is in the repository, where a key could be published by mistake."; exit 1;; esac
for k in lists release; do
  [ ! -e "$dir/$k.pem" ] || { echo "$dir/$k.pem is there already; it stays as it is."; exit 1; }
done
ssl=openssl
if command -v brew > /dev/null; then ssl="$(brew --prefix openssl@3)/bin/openssl"; fi
for k in lists release; do
  "$ssl" genpkey -algorithm ed25519 -out "$dir/$k.pem"
  # The last 32 bytes are the key itself.
  hex=$("$ssl" pkey -in "$dir/$k.pem" -pubout -outform DER | tail -c 32 | od -An -v -tx1 | tr -d ' \n')
  name=$(echo "${k}_KEY" | tr a-z A-Z)
  sed "s/^pub const $name: str = .*/pub const $name: str = \"$hex\"/" "$here/net/keys.blood" > "$dir/keys.tmp"
  cat "$dir/keys.tmp" > "$here/net/keys.blood"
  rm "$dir/keys.tmp"
done
cat <<END
The public halves are in net/keys.blood; commit that. Then give GitHub the secret ones:

  gh secret set FLOAT_LISTS_KEY < "$dir/lists.pem"
  gh secret set FLOAT_RELEASE_KEY --env release < "$dir/release.pem"

First make the environment "release" (Settings, Environments) and name yourself there as the one who
has to approve, so that nothing is signed without you. Afterwards move release.pem off this computer.
END
