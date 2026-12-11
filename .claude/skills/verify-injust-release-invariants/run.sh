#!/bin/bash
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../../.." && pwd)
for name in $(env | sed -n 's/^\(KELTA_[A-Z0-9_]*\)=.*/\1/p'); do unset "$name"; done

if [ ! -x "$repo/node_modules/.bin/electron" ]; then
    echo "Dependencies are missing: run npm ci in $repo first." >&2
    exit 2
fi

jar=$HOME/.cache/tla/tla2tools-1.7.4.jar
sha=936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88
if [ ! -f "$jar" ]; then
    mkdir -p "$(dirname "$jar")"
    curl -fsSL -o "$jar.part" https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar
    mv "$jar.part" "$jar"
fi
echo "$sha  $jar" | shasum -a 256 -c - >/dev/null || {
    echo "$jar is not tla2tools 1.7.4: delete it and run again." >&2
    exit 2
}

work=$(mktemp -d "${TMPDIR:-/tmp}/formal-injust.XXXXXX")
trap 'rm -rf "$work"' EXIT
failed=0

model() {
    local config=$1 expected=$2 out="$work/$1.txt"
    (cd "$here/model" && java -XX:+UseSerialGC -cp "$jar" tlc2.TLC -workers 2 -metadir "$work/$config" \
        -config "$config.cfg" TaskSharing.tla >"$out" 2>&1) || true
    if grep -q "$expected" "$out"; then
        echo "ok   model $config: $expected"
    else
        echo "FAIL model $config: expected \"$expected\""
        grep -vE '^(TLC2|Running|Parsing|Semantic|Starting|Computing|Finished computing)' "$out" | sed -n 1,120p
        failed=1
    fi
}

only=${1:-}
if [ -z "$only" ] || [ "$only" = model ]; then
    ok='Model checking completed. No error has been found.'
    model code-once "$ok"
    model code-lost "$ok"
    model fixed "$ok"
    model known-T1 'Invariant EachTickAppliesOnce is violated.'
    model known-T2 'Invariant NoTickIsLost is violated.'
    model known-T3 'Invariant EachTickAppliesOnce is violated.'
fi
if [ "$only" != model ]; then
    cd "$repo"
    ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
        --config "$here/vitest.config.mjs" --reporter=verbose --silent=false ${only:+"$only"} </dev/null || failed=1
fi

if [ "$failed" = 0 ]; then
    echo "All checks are where they were: the promises hold, except the known findings in SKILL.md."
else
    echo "A check changed. Read \"Reading a result\" in SKILL.md." >&2
fi
exit "$failed"
