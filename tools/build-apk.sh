#!/bin/bash
# Costruisce l'APK senza Gradle. Servono gli strumenti ufficiali Android:
#   BT=cartella dei build-tools   JAR=platforms/android-34/android.jar   KEY=portachiavi.jks   KEYPASS=password
#   tools/build-apk.sh La-Pesca.apk
set -euo pipefail
OUT=$(realpath -m "${1:?nome del file apk}"); ROOT=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T"/{www,gen,classes,dex,res}; cp -r "$ROOT"/{index.html,src,vendor,assets} "$T/www/"; mkdir "$T/assets"; mv "$T/www" "$T/assets/www"
"$BT/aapt2" compile --dir "$ROOT/android/res" -o "$T/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest "$ROOT/android/AndroidManifest.xml" -A "$T/assets" --java "$T/gen" --auto-add-overlay -0 webp -0 woff2 -o "$T/base.apk" "$T/res.zip"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$T/classes" $(find "$ROOT/android/src" "$T/gen" -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$T/dex" $(find "$T/classes" -name '*.class')
(cd "$T/dex" && zip -q "$T/base.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$T/base.apk" "$T/al.apk"
"$BT/apksigner" sign --ks "$KEY" --ks-pass env:KEYPASS --out "$OUT" "$T/al.apk"; rm -f "$OUT.idsig"
"$BT/apksigner" verify --min-sdk-version 26 "$OUT" && ls -la "$OUT" | awk '{printf "%.1f MB  %s\n", $5/1e6, $9}'
