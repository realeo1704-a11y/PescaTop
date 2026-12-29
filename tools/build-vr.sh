#!/bin/bash
# Costruisce l'app nativa per visori (niente browser), senza Gradle. Servono:
#   BT=build-tools  JAR=android.jar  KEY=portachiavi.jks  KEYPASS=password  NDK=android-ndk
#   NODE=nodejs-mobile/android/libnode  SKIA=skia.android-arm64.node  XR=cartella dell'aar openxr_loader  ESBUILD=cartella con node_modules/esbuild
#   OGG=cartella di lavoro (resta tra una volta e l'altra)      tools/build-vr.sh La-Pesca-VR.apk
set -euo pipefail
OUT=$(realpath -m "${1:?nome del file apk}"); ROOT=$(cd "$(dirname "$0")/.." && pwd); O=${OGG:?cartella di lavoro}; mkdir -p "$O"/{o,lib,audio,font}; CC=$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$ROOT/vr/native"
FL="-O2 -fPIC -ffunction-sections -fdata-sections -fvisibility=hidden -I$NODE/include/node -I$XR/prefab/modules/headers/include"; N=()
for f in terzi/libwebp/src/{dec,dsp,utils}/*.c; do o=$O/o/$(echo "$f" | tr / _).o; [ "$o" -nt "$f" ] || N+=("$CC/aarch64-linux-android29-clang $FL -Iterzi/libwebp -c $f -o $o"); done
for f in main gl xr audio webp; do o=$O/o/$f.o; { [ "$o" -nt $f.cpp ] && [ "$o" -nt pesca.h ]; } || N+=("$CC/aarch64-linux-android29-clang++ $FL -std=c++20 -fno-rtti -Wall -Wno-unused-function -c $f.cpp -o $o"); done
[ ${#N[@]} = 0 ] || printf '%s\n' "${N[@]}" | xargs -P4 -I{} sh -c '{}'
cp "$NODE/bin/arm64-v8a/libnode.so" "$XR/jni/arm64-v8a/libopenxr_loader.so" "$CC/../sysroot/usr/lib/aarch64-linux-android/libc++_shared.so" "$O/lib/"
# la libreria di disegno usa le funzioni del motore JavaScript, ma non lo dichiara: Android lo pretende
[ -f "$O/lib/libskia.so" ] || { cp "$SKIA" "$O/lib/libskia.so"; patchelf --add-needed libnode.so --set-soname libskia.so "$O/lib/libskia.so"; }
"$CC/aarch64-linux-android29-clang++" -shared -Wl,-soname,libpesca.so -Wl,--gc-sections -Wl,-z,max-page-size=16384 -Wl,--no-undefined -o "$O/lib/libpesca.so" "$O"/o/*.o -L"$O/lib" -lnode -lopenxr_loader -lEGL -lGLESv3 -llog -lm -ldl; "$CC/llvm-strip" "$O/lib/libpesca.so" "$O/lib/libc++_shared.so"
G=$T/assets/gioco; mkdir -p "$G/assets/fonts" "$T"/{gen,classes,dex,lib/arm64-v8a}; node "$ROOT/vr/impacchetta.mjs" "$ESBUILD" "$G/app.mjs"; cp "$ROOT/vr/js/via.mjs" "$G/"; cp -r "$ROOT"/assets/{sky,tex,trees,ui,hands} "$G/assets/"
[ -n "$(ls -A "$O/audio")" ] || node "$ROOT/vr/tools/suoni.mjs" "$O/audio"; cp -r "$O/audio" "$G/suoni"
python3 -I -c "
import sys
from fontTools.ttLib import TTFont
for w in (500,600,700):
    f=TTFont(f'{sys.argv[1]}/assets/fonts/inter-latin-{w}-normal.woff2'); f.flavor=None; f.save(f'{sys.argv[2]}/inter-{w}.ttf')" "$ROOT" "$G/assets/fonts"
(cd "$G" && find . -type f | sed 's#^\./##' | sort > "$T/elenco" && mv "$T/elenco" elenco.txt)
"$BT/aapt2" compile --dir "$ROOT/vr/android/res" -o "$T/res.zip"; "$BT/aapt2" compile --dir "$ROOT/android/res" -o "$T/res2.zip"
"$BT/aapt2" link -I "$JAR" --manifest "$ROOT/vr/android/AndroidManifest.xml" -A "$T/assets" --java "$T/gen" --auto-add-overlay -0 webp -0 flac -o "$T/base.apk" "$T/res2.zip" "$T/res.zip"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$T/classes" $(find "$ROOT/vr/android/src" "$T/gen" -name '*.java')
"$BT/d8" --release --min-api 29 --lib "$JAR" --output "$T/dex" $(find "$T/classes" -name '*.class'); (cd "$T/dex" && zip -q "$T/base.apk" classes.dex); cp "$O"/lib/*.so "$T/lib/arm64-v8a/"; (cd "$T" && zip -q -6 base.apk lib/arm64-v8a/*.so)
"$BT/zipalign" -f -p 4 "$T/base.apk" "$T/al.apk"; "$BT/apksigner" sign --ks "$KEY" --ks-pass env:KEYPASS --out "$OUT" "$T/al.apk"; rm -f "$OUT.idsig"; "$BT/apksigner" verify --min-sdk-version 29 "$OUT" && ls -la "$OUT" | awk '{printf "%.1f MB  %s\n", $5/1e6, $9}'
