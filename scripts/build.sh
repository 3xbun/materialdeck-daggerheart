#!/usr/bin/env bash
# Build dist/module.zip for a release. Excludes dev files (tests, package.json).
set -euo pipefail
cd "$(dirname "$0")/.."

python3 - <<'PY'
import json, zipfile, pathlib

root = pathlib.Path('.')
version = json.loads((root / 'module.json').read_text())['version']

includes = [
    'module.json',
    'materialdeck-daggerheart.js',
    'helpers.js',
    'LICENSE',
    'CHANGELOG.md',
    'README.md',
]

files = [root / name for name in includes]
files += sorted((root / 'actions').rglob('*.js'))
files += sorted((root / 'lang').rglob('*.json'))

out = root / 'dist' / 'module.zip'
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for path in files:
        zf.write(path, path.relative_to(root).as_posix())

print(f'Built {out} (v{version})')
with zipfile.ZipFile(out) as zf:
    for info in zf.infolist():
        print(f'  {info.file_size:>8}  {info.filename}')
PY
