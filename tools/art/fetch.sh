#!/bin/bash
# fetch.sh <canva export result .json> <folder>: saves the exported pages as pgNN.png
mkdir -p "$2"; jq -r '.job.urls[]' "$1" | while read -r u; do n=$(echo "$u" | grep -o '/00[0-9]*-' | tr -dc 0-9 | sed 's/^0*//'); curl -sS -o "$2/pg$n.png" "$u"; done
