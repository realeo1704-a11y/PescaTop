#!/bin/bash
# Prova l'app nativa su un computer Linux, senza visore:  vr/prove/linux.sh prepara | mani | controller | mosca | luoghi "lago mare" | bersagli
# Servono Node 22, g++, Mesa (libegl-dev libgles-dev), ffmpeg, fonttools e:  ESBUILD=cartella con node_modules/esbuild  SKIA=skia.linux-x64-gnu.node  LAV=cartella di lavoro
# SEVERA=1 imita le schede dei visori: pow() con base negativa dà un valore non valido
set -euo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd); L=${LAV:?cartella di lavoro}; I=$(dirname "$(dirname "$(readlink -f "$(command -v node)")")")/include/node; mkdir -p "$L"/{o,gioco/assets/fonts,foto}
if [ "$1" = prepara ]; then
  cd "$R/vr/native"; for f in terzi/libwebp/src/{dec,dsp,utils}/*.c; do o=$L/o/$(echo "$f" | tr / _).o; [ "$o" -nt "$f" ] || echo "gcc -O2 -fPIC -msse4.1 -Iterzi/libwebp -c $f -o $o"; done | xargs -r -P4 -I{} sh -c '{}'
  g++ -std=c++20 -O2 -fPIC -shared -I"$I" -o "$L/pesca.node" main.cpp gl.cpp xr_finto.cpp webp.cpp audio.cpp "$L"/o/*.o -lEGL -lGLESv2 -ldl -lpthread; ln -sfn "$R"/assets/{sky,tex,trees,ui,hands} "$L/gioco/assets/"
  for w in 500 600 700; do python3 -I -c "import sys; from fontTools.ttLib import TTFont; f=TTFont(sys.argv[1]); f.flavor=None; f.save(sys.argv[2])" "$R/assets/fonts/inter-latin-$w-normal.woff2" "$L/gioco/assets/fonts/inter-$w.ttf"; done
  [ -d "$L/gioco/suoni" ] || node "$R/vr/tools/suoni.mjs" "$L/gioco/suoni"; exit
fi
CHIARO=1 node "$R/vr/impacchetta.mjs" "$ESBUILD" "$L/app-$1.mjs"; export PESCA_ROOT=$L/gioco PESCA_FILES=$L/file-$1 PESCA_NODE=$L/pesca.node PESCA_SKIA=$SKIA PESCA_APP=$L/app-$1.mjs DISABLE_SYSTEM_FONTS_LOAD=1 DOVE=$L/foto MODO=$1; rm -rf "$PESCA_FILES"; mkdir -p "$PESCA_FILES"
case $1 in mani | controller | mosca) P=partita;; *) P=$1;; esac; export PASSI=$R/vr/prove/$P.mjs LUOGHI=${2:-lago mare} W=${W:-420} H=${H:-420}; node --import "$R/tools/three-hook.mjs" "$R/vr/prove/avvio.mjs" 2>&1 | { grep -vE "ALSA|[Jj]ack|Cannot connect" || true; }; exit "${PIPESTATUS[0]}"
