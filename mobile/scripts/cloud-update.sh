#!/usr/bin/env bash
# Envoie une mise à jour JavaScript aux iPhone qui ont l'app (Expo Updates), sans nouveau build TestFlight.
# Usage, depuis la racine du dépôt ou depuis mobile/ :
#   bash scripts/cloud-update.sh --prepare     # depuis mobile/, sans publication
#   bash mobile/scripts/cloud-update.sh "Message de la mise à jour"  # depuis la racine
# Authentification : EXPO_TOKEN (jamais dans le dépôt), ou la session `eas login` du Mac.
# La configuration Supabase du bundle (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY) vient de
# l'environnement EAS « production » ; si les deux sont déjà exportées dans le shell, elles sont prises telles quelles.
# Seuls les builds au même « fingerprint » natif reçoivent la mise à jour : après un changement natif
# (module, greffon, permission, icône, ios/), il faut un nouveau build Xcode Cloud.
set -euo pipefail
cd "$(dirname "$0")/.."

# --prepare construit et contrôle uniquement un export local. La publication
# repasse toujours par la vérification du runtime et reconstruit le paquet.
PREPARE=false
if [ "${1:-}" = "--prepare" ]; then
  PREPARE=true
  shift
fi
[ -d node_modules ] || npm ci --no-audit --no-fund
HAVE="$(node_modules/.bin/expo-updates fingerprint:generate --platform ios | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).hash))')"
[[ "$HAVE" =~ ^[0-9a-f]{40}$ ]] || { echo "Empreinte iOS illisible."; exit 1; }
WANT="$(sed '/^#/d' scripts/runtime-installe.txt | tr -d '[:space:]')"
if [ "$WANT" != "$HAVE" ]; then
  echo "Empreinte calculée $HAVE différente de la référence installée $WANT."
  if ! $PREPARE; then echo "Publication bloquée. Vérifier le runtime installé."; exit 1; fi
fi
if ! $PREPARE && [ -z "${EXPO_TOKEN:-}" ] && ! npx --yes eas-cli@latest whoami > /dev/null 2>&1; then
  echo "Ni EXPO_TOKEN ni session EAS (eas login) : mise à jour annulée."; exit 1
fi

MSG="${1:-$(git log -1 --pretty=%s)}"

# Le bundle est construit ici puis vérifié : une mise à jour sans configuration Supabase ferait planter
# l'app au lancement sur tous les téléphones. Les guillemets simples sont voulus : les variables sont lues
# par le shell qui exécute la commande, jamais affichées.
mkdir -p dist
export OTA_DIR="$(mktemp -d "$PWD/dist/ota-ios.XXXXXXXX")"
EXPORT_VERIFIE='set -e
[ -n "${EXPO_PUBLIC_SUPABASE_URL:-}" ] && [ -n "${EXPO_PUBLIC_SUPABASE_ANON_KEY:-}" ] || { echo "Configuration Supabase absente de l’environnement : mise à jour annulée."; exit 1; }
node_modules/.bin/expo export --platform ios --output-dir "$OTA_DIR" --clear --max-workers 2
grep -rqaF "$EXPO_PUBLIC_SUPABASE_URL" "$OTA_DIR/_expo/static/js/ios" && grep -rqaF "$EXPO_PUBLIC_SUPABASE_ANON_KEY" "$OTA_DIR/_expo/static/js/ios" || { echo "Configuration Supabase absente du bundle : mise à jour annulée."; exit 1; }'

if [ -n "${EXPO_PUBLIC_SUPABASE_URL:-}" ] && [ -n "${EXPO_PUBLIC_SUPABASE_ANON_KEY:-}" ]; then
  bash -c "$EXPORT_VERIFIE"
else
  npx --yes eas-cli@latest env:exec production "$EXPORT_VERIFIE" --non-interactive
fi

node scripts/verify-ota.mjs "$OTA_DIR"
if $PREPARE; then
  printf 'Export local vérifié dans %s\nRuntime %s\nAucune publication.\n' "$OTA_DIR" "$HAVE"
  exit 0
fi

npx --yes eas-cli@latest update --channel production --environment production --platform ios --skip-bundler --input-dir "$OTA_DIR" --message "$MSG" --non-interactive
echo "Mise à jour envoyée. Ferme et rouvre l'app sur l'iPhone ; le bandeau « Nouvelle version prête » propose de redémarrer."
