#!/usr/bin/env bash
# Export once on the GitHub runner. Both server architectures use the same WASM.
set -euo pipefail
cd "$(dirname "$0")/.."
base=https://github.com/godotengine/godot-builds/releases/download/4.5.1-stable
editor=Godot_v4.5.1-stable_linux.x86_64
archive=Godot_v4.5.1-stable_export_templates.tpz
mkdir -p sdk/godot downloads/play windows/out
(
  cd sdk
  fetch() {
    if [[ ! -f $1 ]]; then
      curl --fail --silent --show-error -L --retry 3 -o "$1" "$base/$1"
    fi
    printf '%s  %s\n' "$2" "$1" | sha512sum --check -
  }
  # Godot 4.5.1-stable SHA512-SUMS.txt
  fetch "$editor.zip" 5bccbed65a94b82c7c319fdb15719ee8113a6e503976cc54e16f1c61fe95f3d74e5e40b8449b5bb89ff7f424574c20af01a4f5ef08b389e4dc338b245185b0b9
  fetch "$archive" 8a65c73541184fbcf1a7afedb37c9c15ed0f3babdaafe36ff47ccc515548ac84bc7563ba5b94c253e6085b121ac608b7e03d35dfc0b2c8c690a646a8755b57e5
  unzip -oq "$editor.zip" "$editor" -d godot
  unzip -oq "$archive" templates/web_nothreads_release.zip -d godot
)
godot="$PWD/sdk/godot/$editor"
export GODOT_SILENCE_ROOT_WARNING=1
npm run native:content
"$godot" --headless --path native --script relief.gd
"$godot" --headless --path native --import > windows/out/import.log
# Match the texture size limit used by the Windows release.
shopt -s nullglob
textures=(native/models/*.webp.import)
if (( ${#textures[@]} )); then
  sed -i 's|process/size_limit=0$|process/size_limit=512|' "${textures[@]}"
  "$godot" --headless --path native --import > windows/out/resize.log
fi
log=windows/out/web-export.log
if ! "$godot" --headless --path native --export-release LAN "$PWD/downloads/play/index.html" > "$log" 2>&1 || grep -Eq 'SCRIPT ERROR|ERROR:' "$log"; then
  tail -n 80 "$log"
  exit 1
fi
node windows/web.mjs
