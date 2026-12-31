#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
task_dir=$(mktemp -d /tmp/tablee-widget-check.XXXXXX)
trap 'rm -rf "$task_dir"' EXIT
sed '/^import Darwin$/d; /^enum TableeStore {/,$d' ios/TableeShared/TableeStore.swift > "$task_dir/Model.swift"
for nom in widget-store widget-ticket widget-chronologie; do
  # Swift n'accepte du code hors fonction que dans main.swift.
  cp "tests/native/$nom.swift" "$task_dir/main.swift"
  swiftc "$task_dir/Model.swift" ios/TableeShared/TableeTicket.swift "$task_dir/main.swift" -o "$task_dir/$nom"
  "$task_dir/$nom"
done
