#!/bin/sh
# Build and verify fresh copies outside the release directory.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
out=${1:?usage: Worksheets/rebuild.sh /absolute/new/output/dir}
case "$out" in /*) ;; *) echo "Use an absolute output path" >&2; exit 2;; esac
case "$out/" in "$root/"*) echo "Build outside the release tree" >&2; exit 2;; esac
test ! -e "$out" || { echo "Output already exists: $out" >&2; exit 2; }
: "${CODEX_PRIMARY_RUNTIME_NODE:?Use the bundled Artifact Tool Node}"
: "${CODEX_PRIMARY_RUNTIME_NODE_MODULES:?Use the bundled Artifact Tool modules}"
scratch=$(mktemp -d "${TMPDIR:-/tmp}/prisma-toolkit.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
ln -s "$CODEX_PRIMARY_RUNTIME_NODE_MODULES" "$scratch/node_modules"
cp "$root/Worksheets/build-worksheets.mjs" "$root/QA/test_030_toolkit.mjs" "$scratch"
mkdir -p "$out/qa" "$scratch/calc" "$scratch/cache"
export XDG_CACHE_HOME="$scratch/cache"
"$CODEX_PRIMARY_RUNTIME_NODE" "$scratch/build-worksheets.mjs" "$out" "$out/previews"
mv "$out/formula-tests.txt" "$out/qa/"
for p in "$out/"*.xlsx; do python "$root/Worksheets/protect-inputs.py" "$p"; done >"$out/qa/ooxml-validation.txt"
VERIFY_FINAL=1 "$CODEX_PRIMARY_RUNTIME_NODE" "$scratch/build-worksheets.mjs" "$out"
"$CODEX_PRIMARY_RUNTIME_NODE" "$scratch/test_030_toolkit.mjs" "$root" "$out" >"$out/qa/edge-cases-041.txt"
if [ -n "${SOFFICE:-}" ]; then
  MAX_CONCURRENCY=1 OMP_NUM_THREADS=1 SAL_DISABLE_OPENCL=1 SAL_DISABLE_SKIA=1 "$SOFFICE" --headless "-env:UserInstallation=file://$scratch/profile" --convert-to xlsx --outdir "$scratch/calc" "$out/"*.xlsx
  python "$root/Worksheets/qa/verify-calc-reopen.py" "$out" "$scratch/calc" >"$out/qa/libreoffice-calc.txt"
else
  printf '%s\n' 'Not run: SOFFICE was not specified.' >"$out/qa/libreoffice-calc.txt"
fi
(cd "$out" && sha256sum -- *.xlsx >SHA256SUMS.txt)
