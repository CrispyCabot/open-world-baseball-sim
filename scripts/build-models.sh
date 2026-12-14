#!/bin/sh
# Rebuilds every vehicle, prop and store item GLB from its Sculta source, plus a lite vehicle GLB for parked and traffic cars:
# wheel wells cut to a tenth, parts of 90 or more triangles to a quarter and parts of 60 to 89 to a half. Sculta (GPL-3) runs offline only.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/app/src/assets/models/vehicles"
lite=$(mktemp -d)
trap 'rm -rf "$lite"' EXIT
sculta() { npx -y sculta-3d@0.4.6 "$@"; }
mkdir -p "$out"
for source in "$root"/models/vehicles/*.sculta; do
  name=$(basename "$source" .sculta)
  echo "$name"
  sculta eval --scene --out "$out/$name.glb" "$source" > /dev/null
  cp "$source" "$lite/$name.sculta"
  sculta eval --scene --json "$source" | node -e '
    let json = "";
    process.stdin.on("data", (chunk) => (json += chunk)).on("end", () => {
      for (const [part, mesh] of Object.entries(JSON.parse(json).parts)) if (mesh.tris >= 60) {
        const ratio = part === "wells" ? 0.1 : mesh.tris >= 90 ? 0.25 : 0.5;
        console.log(`${part} = ${part} | decimate(ratio=${ratio})`);
      }
    });' >> "$lite/$name.sculta"
  sculta eval --no-strict --scene --out "$out/$name-lite.glb" "$lite/$name.sculta" > /dev/null
done
for folder in props items; do
  mkdir -p "$root/app/src/assets/models/$folder"
  for source in "$root/models/$folder"/*.sculta; do
    name=$(basename "$source" .sculta)
    echo "$folder/$name"
    sculta eval --scene --out "$root/app/src/assets/models/$folder/$name.glb" "$source" > /dev/null
  done
done
