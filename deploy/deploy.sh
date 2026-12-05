#!/bin/bash
# deploy.sh — build and run the Kembar static site (nginx, PRD K5) on this host behind Traefik.
#   bash deploy/deploy.sh            build at HEAD (git archive: only committed files ship), probe, swap, verify
#   bash deploy/deploy.sh --status   live tag, previous tag, holder, public status
#   bash deploy/deploy.sh --undur    go back to the image in deploy/PREVIOUS_TAG
#   bash deploy/deploy.sh --pegang   (re)create the stopped holder for the previous image
# A file deploy/KUNCI (host-only, git-ignored) locks deploy and rollback: after a contest closes nothing may change the site.
# Site values (name, host, entry labels) come from deploy/site.env; host overrides from dalaman/pasang/hos.env
# when present (git-ignored). The rollback image is held by the stopped container <name>-pegang-undur and by
# the hourly host job (~/ops/depot/pegang-undur.conf line `<name> <name>`). Only old tags of <name> are removed.
set -euo pipefail
cd "$(dirname "$0")/.."

# shellcheck disable=SC1091
. deploy/site.env
# shellcheck disable=SC1091
[ -f dalaman/pasang/hos.env ] && . dalaman/pasang/hos.env
: "${SITE_NAME:?deploy/site.env}" "${SITE_HOST:?deploy/site.env}" "${SITE_ENTRI:?deploy/site.env}" "${SITE_ENTRI_TAMAT:?deploy/site.env}"

NAME=$SITE_NAME
HOLDER=$NAME-pegang-undur
HOST_NAME=$SITE_HOST
URL="https://$HOST_NAME/"
ROUTE_SRC=deploy/$NAME.traefik.yaml
ROUTE_DST=coolify-proxy:/traefik/dynamic/$NAME.yaml
MIN_FREE_GB="${MIN_FREE_GB:-20}"
CPUS="${SITE_CPUS:-0.5}"
MEMORY="${SITE_MEMORY:-64m}"
HEALTH_WAIT_S="${HEALTH_WAIT_S:-60}"
PUBLIC_TRIES="${PUBLIC_TRIES:-6}"     # a fresh route needs >= 3 x 10 s before it counts as failed
KEEP_TAGS="${KEEP_TAGS:-3}"
LABELS=(--label "sasateguh.projek=$NAME" --label "entri=$SITE_ENTRI" --label "entri.tamat=$SITE_ENTRI_TAMAT")
RUN_FS=(--read-only --tmpfs /var/cache/nginx:size=8m --tmpfs /var/run:size=1m --tmpfs /tmp:size=8m)

fail() { echo "deploy FAILED: $*" >&2; exit 1; }
step() { echo "· $*"; }
label() { docker inspect -f "{{index .Config.Labels \"$2\"}}" "$1" 2>/dev/null || true; }

hold() {
  local prev
  # First deploy has no previous image: hold the current one so a host image prune cannot take it.
  prev=$(cat deploy/PREVIOUS_TAG 2>/dev/null || cat deploy/CURRENT_TAG 2>/dev/null) || { echo "  no tag to hold yet"; return 0; }
  docker image inspect "$NAME:$prev" >/dev/null 2>&1 || { echo "WARNING: $NAME:$prev not on disk; --undur will fail" >&2; return 1; }
  docker rm -fv "$HOLDER" >/dev/null 2>&1 || true
  docker create --name "$HOLDER" --network none --restart no --label sasateguh.peranan=undur \
    --label "sasateguh.tag=$prev" "${LABELS[@]}" "$NAME:$prev" >/dev/null
  echo "  holder $HOLDER → $NAME:$prev"
}

status() {
  echo "live     : $(label "$NAME" sasateguh.tag) ($(docker inspect -f '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo absent))"
  echo "current  : $(cat deploy/CURRENT_TAG 2>/dev/null || echo -)"
  echo "previous : $(cat deploy/PREVIOUS_TAG 2>/dev/null || echo -) (holder: $(label "$HOLDER" sasateguh.tag))"
  echo "public   : $URL → $(curl -s -m 15 -o /dev/null -w '%{http_code}' "$URL" || true)"
}

wait_healthy() {  # $1 = container
  local i s=gone
  for i in $(seq "$((HEALTH_WAIT_S / 3))"); do
    s=$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null || echo gone)
    [ "$s" = healthy ] && return 0
    if [ "$s" = gone ] || [ "$s" = unhealthy ]; then break; fi
    sleep 3
  done
  echo "  $1 not healthy ($s); last log lines:" >&2
  docker logs --tail 20 "$1" >&2 2>&1 || true
  return 1
}

probe() {  # $1 = tag; run without a network and check it answers before anything is replaced
  local p="$NAME-probe" ok=0
  docker rm -fv "$p" >/dev/null 2>&1 || true
  docker run -d --name "$p" --network none "${RUN_FS[@]}" --cpus "$CPUS" --memory "$MEMORY" "$NAME:$1" >/dev/null
  wait_healthy "$p" || ok=1
  docker rm -fv "$p" >/dev/null 2>&1 || true
  return $ok
}

run_container() {  # $1 = tag
  docker rm -fv "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --network coolify --restart unless-stopped --cpus "$CPUS" --memory "$MEMORY" \
    "${RUN_FS[@]}" "${LABELS[@]}" --label "sasateguh.tag=$1" "$NAME:$1" >/dev/null
}

verify_public() {
  local i code
  for i in $(seq "$PUBLIC_TRIES"); do
    code=$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$URL" || true)
    echo "  [$i] $URL → $code"
    [ "$code" = 200 ] && return 0
    sleep 10
  done
  return 1
}

route() {
  [ -n "$(dig +short "$HOST_NAME" | head -1)" ] || fail "$HOST_NAME does not resolve; refusing to add a letsencrypt router"
  docker cp "$ROUTE_SRC" "$ROUTE_DST" >/dev/null
}

swap_to() {  # $1 = tag
  run_container "$1" && wait_healthy "$NAME" || return 1
  route
  verify_public
}

undur() {
  local prev
  prev=$(cat deploy/PREVIOUS_TAG 2>/dev/null) || fail "no deploy/PREVIOUS_TAG"
  docker image inspect "$NAME:$prev" >/dev/null 2>&1 || fail "$NAME:$prev not on disk"
  step "rolling back to $prev"
  swap_to "$prev" || fail "rollback image $prev did not come up"
  cp deploy/CURRENT_TAG deploy/FAILED_TAG 2>/dev/null || true
  echo "$prev" > deploy/CURRENT_TAG
  echo "rolled back to $prev"
}

prune_old() {
  local keep
  keep=$(printf '%s\n' "$(cat deploy/CURRENT_TAG 2>/dev/null)" "$(cat deploy/PREVIOUS_TAG 2>/dev/null)")
  docker image ls "$NAME" --format '{{.Tag}} {{.CreatedAt}}' | sort -k2 -r | awk '{print $1}' | tail -n +"$((KEEP_TAGS + 1))" |
    while read -r t; do
      grep -qx "$t" <<<"$keep" || docker image rm "$NAME:$t" >/dev/null 2>&1 || true
    done
}

deploy() {
  if docker inspect "$NAME" >/dev/null 2>&1 && [ "$(label "$NAME" sasateguh.projek)" != "$NAME" ]; then
    fail "a container named $NAME exists and is not ours"
  fi
  local free tag live
  free=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
  [ "$free" -ge "$MIN_FREE_GB" ] || fail "only ${free} GB free on / (need $MIN_FREE_GB)"
  [ -z "$(git status --porcelain -- src public index.html package.json package-lock.json deploy/Dockerfile deploy/nginx.conf deploy/headers.conf deploy/site.env)" ] ||
    echo "WARNING: uncommitted changes are NOT shipped (build uses git archive HEAD)" >&2
  tag="$(git rev-parse --short=12 HEAD)"

  step "building $NAME:$tag from git archive HEAD (free ${free} GB)"
  git archive --format=tar HEAD | "$HOME/bin/bina-imej.sh" -f deploy/Dockerfile -t "$NAME:$tag" - || fail "image build"

  step "probing $NAME:$tag without a network"
  probe "$tag" || fail "new image did not become healthy; live container untouched"

  live=$(label "$NAME" sasateguh.tag)
  if [ -n "$live" ] && [ "$live" != "$tag" ]; then echo "$live" > deploy/PREVIOUS_TAG; fi

  step "swapping to $tag"
  if ! swap_to "$tag"; then
    echo "$tag" > deploy/FAILED_TAG
    if [ -n "$live" ] && [ "$live" != "$tag" ]; then echo "$live" > deploy/CURRENT_TAG; undur; fi
    fail "new container not reachable at $URL"
  fi
  echo "$tag" > deploy/CURRENT_TAG
  hold || true
  prune_old
  echo "deployed $NAME:$tag → $URL"
}

locked() { [ ! -e deploy/KUNCI ] || fail "deploys are locked (deploy/KUNCI: $(head -c 200 deploy/KUNCI))"; }

case "${1:-}" in
  "") locked; deploy ;;
  --status) status ;;
  --undur) locked; undur ;;
  --pegang) hold ;;
  *) echo "usage: bash deploy/deploy.sh [--status|--undur|--pegang]" >&2; exit 2 ;;
esac
