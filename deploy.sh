#!/usr/bin/env bash
# deploy.sh — the single entry point for running Jafari Charts locally: the docs site
# (with the playground) and Storybook as background dev servers, the build, the checks
# and switching between branches and tags. Run `./deploy.sh help` for the commands.
#
# Settings: the defaults below, then deploy.env in the repository root (see
# deploy.env.example), then environment variables (the environment wins).
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
cd "$ROOT"

# Environment values win over deploy.env: remember them before anything is assigned.
_env_names=()
_env_values=()
for _v in $(compgen -e); do
  case $_v in DEPLOY_*) _env_names+=("$_v") && _env_values+=("${!_v}") ;; esac
done

# ---- Defaults ------------------------------------------------------------------------
DEPLOY_STATE_DIR=.deploy           # pids/, logs/, state (current and previous ref)
DEPLOY_PORT_DOCS=5180              # docs site + playground (Vite dev server)
DEPLOY_PORT_STORYBOOK=6006         # Storybook
# shellcheck disable=SC2034 # DEPLOY_<NAME> is read indirectly (enabled)
DEPLOY_DOCS=1                      # include the docs site in `all`
# shellcheck disable=SC2034
DEPLOY_STORYBOOK=1                 # include Storybook in `all`
DEPLOY_UP_TIMEOUT=120              # seconds `up` waits for a server to answer over HTTP
DEPLOY_SKIP_BUILD=0                # 1: `switch` does not run the build
DEPLOY_NAME=local                  # suffix in the names of the e2e Docker containers
DEPLOY_PLAYWRIGHT_IMAGE=mcr.microsoft.com/playwright:v1.64.1-noble # same image as CI
# ---------------------------------------------------------------------------------------

DEPLOY_ENV_FILE="$ROOT/deploy.env"
if [[ -f $DEPLOY_ENV_FILE ]]; then
  # shellcheck source=/dev/null
  . "$DEPLOY_ENV_FILE"
fi
for _i in "${!_env_names[@]}"; do
  printf -v "${_env_names[$_i]}" '%s' "${_env_values[$_i]}"
done
unset _v _i

PROJECT=jafari-charts
COMPONENTS=(docs storybook)
DEFAULT_COMPONENT=docs
case $DEPLOY_STATE_DIR in /*) STATE=$DEPLOY_STATE_DIR ;; *) STATE="$ROOT/$DEPLOY_STATE_DIR" ;; esac
PIDS="$STATE/pids"
LOGS="$STATE/logs"
STATE_FILE="$STATE/state"

# ---- Output --------------------------------------------------------------------------
say() { printf '%s\n' "$*"; }
warn() { printf 'deploy.sh: %s\n' "$*" >&2; }
die() { warn "$*"; exit 1; }
usage_error() { warn "$*"; warn "run ./deploy.sh help"; exit 2; }
not_applicable() { warn "$*"; exit 2; }
row() { printf '%-10s %-9s %s\n' "$1" "$2" "$3"; }

# ---- Components ----------------------------------------------------------------------
is_component() {
  local c
  for c in "${COMPONENTS[@]}"; do [[ $c == "$1" ]] && return 0; done
  return 1
}

# Sets SELECTED from the component argument: none → the default, `all` → every enabled one.
SELECTED=()
select_components() {
  local arg=${1:-$DEFAULT_COMPONENT} c
  SELECTED=()
  if [[ $arg == all ]]; then
    for c in "${COMPONENTS[@]}"; do
      if enabled "$c"; then SELECTED+=("$c"); fi
    done
    ((${#SELECTED[@]})) || usage_error "every component is disabled (DEPLOY_<NAME>=0)"
    return 0
  fi
  is_component "$arg" || usage_error "unknown component '$arg' (components: ${COMPONENTS[*]}, all)"
  SELECTED=("$arg")
}

enabled() {
  local var
  var="DEPLOY_$(printf '%s' "$1" | tr '[:lower:]' '[:upper:]')"
  [[ ${!var:-1} == 1 ]]
}

port_of() {
  case $1 in
    docs) say "$DEPLOY_PORT_DOCS" ;;
    storybook) say "$DEPLOY_PORT_STORYBOOK" ;;
  esac
}

url_of() { say "http://localhost:$(port_of "$1")/"; }

# The commands are the apps' own package scripts; the port always comes from here.
start_command() {
  local port
  port=$(port_of "$1")
  case $1 in
    docs) printf '%s\0' pnpm --filter @startupjafari/charts-docs run dev --port "$port" --strictPort ;;
    storybook) printf '%s\0' pnpm --filter @startupjafari/charts-storybook run storybook -p "$port" --exact-port --ci ;;
  esac
}

# Local data `reset` removes besides the log: build output and dev-server caches.
local_data_of() {
  case $1 in
    docs) say apps/docs/dist apps/docs/node_modules/.vite ;;
    storybook) say apps/storybook/storybook-static apps/storybook/node_modules/.cache ;;
  esac
}

# ---- Node via nvm and .nvmrc ---------------------------------------------------------
node_major_ok() {
  command -v node >/dev/null 2>&1 &&
    [[ $(node -p 'process.versions.node.split(".")[0]' 2>/dev/null) == "${1%%.*}" ]]
}

need_node() {
  local want nvm_sh
  want=$(tr -d ' \r\n' <"$ROOT/.nvmrc")
  want=${want#v}
  if ! node_major_ok "$want"; then
    nvm_sh="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    if [[ -s $nvm_sh ]]; then
      set +eu
      # shellcheck source=/dev/null
      . "$nvm_sh" --no-use
      nvm use --silent "$want" >/dev/null 2>&1
      set -eu
    fi
  fi
  node_major_ok "$want" ||
    die "Node $want is required (.nvmrc); found $(node -v 2>/dev/null || echo none). With nvm: nvm install $want"
  command -v pnpm >/dev/null 2>&1 ||
    die "pnpm is not installed: corepack enable (or npm install -g pnpm@$(pnpm_wanted))"
}

pnpm_wanted() { sed -n 's/.*"packageManager": *"pnpm@\([^"]*\)".*/\1/p' "$ROOT/package.json"; }

need_deps() {
  need_node
  if [[ ! -f $ROOT/node_modules/.modules.yaml ]]; then
    say "Installing dependencies (pnpm install --frozen-lockfile)…"
    pnpm install --frozen-lockfile
  fi
}

# ---- Processes -----------------------------------------------------------------------
# A pid file holds "pid start-time": a recycled pid of another program never matches.
start_time() { ps -o lstart= -p "$1" 2>/dev/null | sed 's/^ *//'; }

# Prints the pid when the component runs and was started by this script.
pid_of() {
  local file="$PIDS/$1.pid" pid started
  [[ -f $file ]] || return 1
  read -r pid started <"$file" || true
  [[ -n ${pid:-} ]] || return 1
  [[ -n $(start_time "$pid") && $(start_time "$pid") == "$started" ]] || return 1
  say "$pid"
}

http_ok() { curl -fsS -o /dev/null --max-time 3 "$1" 2>/dev/null; }

port_busy() {
  if command -v ss >/dev/null 2>&1; then
    [[ -n $(ss -Hltn "sport = :$1" 2>/dev/null) ]]
  else
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null || (exec 3<>"/dev/tcp/::1/$1") 2>/dev/null
  fi
}

# Runs a command in a new session so `down` can stop its whole process group.
detach() {
  if command -v setsid >/dev/null 2>&1; then
    exec setsid "$@"
  else
    exec perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV or die "exec: $!"' "$@"
  fi
}

component_state() {
  local pid
  if pid=$(pid_of "$1"); then
    if http_ok "$(url_of "$1")"; then say running; else say failing; fi
  elif [[ -f $PIDS/$1.pid ]]; then
    say exited
  else
    say stopped
  fi
}

start_component() {
  local c=$1 port pid log cmd=() waited=0
  port=$(port_of "$c")
  log="$LOGS/$c.log"
  if pid_of "$c" >/dev/null; then
    say "$c is already running (pid $(pid_of "$c"))"
    return 0
  fi
  rm -f "$PIDS/$c.pid"
  if port_busy "$port"; then
    warn "port $port for $c is in use by another program; free it or set DEPLOY_PORT_$(printf '%s' "$c" | tr '[:lower:]' '[:upper:]')"
    return 1
  fi
  mkdir -p "$PIDS" "$LOGS"
  while IFS= read -r -d '' part; do cmd+=("$part"); done < <(start_command "$c")
  say "Starting $c on port $port: ${cmd[*]}"
  printf '\n==== %s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "${cmd[*]}" >>"$log"
  detach "${cmd[@]}" >>"$log" 2>&1 </dev/null &
  pid=$!
  printf '%s %s\n' "$pid" "$(start_time "$pid")" >"$PIDS/$c.pid"
  until http_ok "$(url_of "$c")"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$PIDS/$c.pid"
      warn "$c exited during start; last lines of $log:"
      tail -n 20 "$log" >&2
      return 1
    fi
    if ((waited >= DEPLOY_UP_TIMEOUT)); then
      warn "$c did not answer on $(url_of "$c") within ${DEPLOY_UP_TIMEOUT}s; see ./deploy.sh logs $c"
      return 1
    fi
    sleep 1
    waited=$((waited + 1))
  done
}

stop_component() {
  local c=$1 pid i
  if ! pid=$(pid_of "$c"); then
    [[ -f $PIDS/$c.pid ]] && rm -f "$PIDS/$c.pid" && say "$c: removed a stale pid file"
    return 0
  fi
  say "Stopping $c (pid $pid)"
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  for ((i = 0; i < 20; i++)); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.5
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
  fi
  rm -f "$PIDS/$c.pid"
}

print_status() {
  local c state address rc=0 any=0
  for c in "${COMPONENTS[@]}"; do
    state=$(component_state "$c")
    address=$(url_of "$c")
    case $state in
      running) any=1 ;;
      stopped) address=- ;;
      *) rc=1 ;;
    esac
    row "$c" "$state" "$address"
  done
  ((any)) || rc=1
  return "$rc"
}

# ---- State (current and previous ref) ------------------------------------------------
state_get() { [[ -f $STATE_FILE ]] && sed -n "s/^$1=//p" "$STATE_FILE" | tail -n 1; }

state_set_refs() {
  mkdir -p "$STATE"
  printf 'current=%s\nprevious=%s\n' "$1" "$2" >"$STATE_FILE"
}

current_ref() { git symbolic-ref -q --short HEAD || git rev-parse --short HEAD; }

# ---- Commands ------------------------------------------------------------------------
cmd_help() {
  cat <<EOF
Jafari Charts — ./deploy.sh <command> [component]

Components: docs (default; docs site + playground, port $DEPLOY_PORT_DOCS),
            storybook (port $DEPLOY_PORT_STORYBOOK), all (every component enabled by DEPLOY_<NAME>=1).
Dev servers resolve the workspace packages to their TypeScript sources: no build needed.

  help                      this list
  doctor                    tools and versions (Node from .nvmrc via nvm, pnpm, curl, Docker), free ports
  up [component]            start in the background (installs dependencies if missing)
  down [component]          stop what this script started
  restart [component]       down + up
  status                    name, state, address; exit 1 if a started server fails or none runs
  logs [component] [--no-follow]
                            tail the dev server log (follows by default)
  reset [component] [--yes] down + delete the log, build output and dev caches (asks without --yes)
  build                     packages/*/dist, apps/docs/dist (static site), apps/storybook/storybook-static
  test                      format check + pnpm check: lint, types, unit tests, build, size budgets, pack
  test --e2e [args]         Playwright suites in the pinned Playwright Docker image (as CI); args go to
                            'playwright test', e.g. --project firefox, -c playwright.docs.config.ts
  test --visual [args]      the same, only @visual screenshot tests (--update-snapshots refreshes them)
  switch <ref>              refuse on local changes; down → git switch → install if the lockfile
                            changed → build → up; 'switch -' returns to the previous ref
  config                    effective settings (secrets hidden)
  seed, unseed              not applicable: there is no runtime data (exit 2)
  server <action>           not applicable: Jafari Charts has no server form (exit 2)

Settings: deploy.env (see deploy.env.example), then environment variables.
State: $DEPLOY_STATE_DIR/ (pids, logs, state).
EOF
}

cmd_doctor() {
  local rc=0 want_node want_pnpm have c port
  check() { row "$1" "$2" "$3"; [[ $2 != FAIL ]] || rc=1; }
  want_node=$(tr -d ' \r\n' <"$ROOT/.nvmrc")
  want_pnpm=$(pnpm_wanted)
  check bash ok "$BASH_VERSION"
  if command -v git >/dev/null 2>&1; then check git ok "$(git --version | cut -d' ' -f3)"; else check git FAIL "not found"; fi
  if (need_node) >/dev/null 2>&1; then
    have=$(need_node >/dev/null 2>&1 && node -v)
    check node ok "$have (.nvmrc: $want_node)"
    have=$(need_node >/dev/null 2>&1 && pnpm -v)
    if [[ $have == "$want_pnpm" ]]; then check pnpm ok "$have"; else check pnpm warn "$have, package.json wants $want_pnpm"; fi
  else
    check node FAIL "Node $want_node from .nvmrc not available (nvm install $want_node), found $(node -v 2>/dev/null || echo none)"
    if command -v pnpm >/dev/null 2>&1; then check pnpm ok "$(pnpm -v)"; else check pnpm FAIL "not found (wants $want_pnpm)"; fi
  fi
  if [[ -f $ROOT/node_modules/.modules.yaml ]]; then check deps ok "node_modules installed"; else check deps warn "not installed; up/build/test install them"; fi
  if command -v curl >/dev/null 2>&1; then check curl ok "$(curl --version | head -n 1 | cut -d' ' -f2)"; else check curl FAIL "not found (status and up need it)"; fi
  if ! command -v docker >/dev/null 2>&1; then
    check docker warn "not found; only test --e2e/--visual need it"
  elif have=$(docker version --format '{{.Server.Version}}' 2>/dev/null); then
    check docker ok "$have (test --e2e/--visual)"
  else
    check docker warn "daemon not reachable; only test --e2e/--visual need it"
  fi
  for c in "${COMPONENTS[@]}"; do
    port=$(port_of "$c")
    if pid_of "$c" >/dev/null; then
      check "port $port" ok "used by $c started by this script"
    elif port_busy "$port"; then
      check "port $port" FAIL "in use by another program ($c needs it)"
    else
      check "port $port" ok "free ($c)"
    fi
  done
  return "$rc"
}

cmd_up() {
  local c rc=0
  [[ $# -le 1 ]] || usage_error "up takes one component"
  select_components "${1:-}"
  need_deps
  for c in "${SELECTED[@]}"; do start_component "$c" || rc=1; done
  print_status || true
  return "$rc"
}

cmd_down() {
  local c
  [[ $# -le 1 ]] || usage_error "down takes one component"
  select_components "${1:-}"
  for c in "${SELECTED[@]}"; do stop_component "$c"; done
}

cmd_restart() {
  cmd_down "$@"
  cmd_up "$@"
}

cmd_logs() {
  local comp="" follow=1 arg log
  for arg in "$@"; do
    case $arg in
      --no-follow) follow=0 ;;
      -f | --follow) follow=1 ;;
      -*) usage_error "unknown option '$arg' for logs" ;;
      *) [[ -z $comp ]] || usage_error "logs takes one component"; comp=$arg ;;
    esac
  done
  [[ $comp != all ]] || usage_error "logs needs one component"
  select_components "$comp"
  comp=${SELECTED[0]}
  log="$LOGS/$comp.log"
  [[ -f $log ]] || die "no log for $comp yet (./deploy.sh up $comp)"
  if ((follow)); then exec tail -n 100 -f "$log"; else tail -n 100 "$log"; fi
}

cmd_reset() {
  local comp="" yes=0 arg c answer paths=() more=()
  for arg in "$@"; do
    case $arg in
      --yes | -y) yes=1 ;;
      -*) usage_error "unknown option '$arg' for reset" ;;
      *) [[ -z $comp ]] || usage_error "reset takes one component"; comp=$arg ;;
    esac
  done
  select_components "$comp"
  for c in "${SELECTED[@]}"; do
    paths+=("$DEPLOY_STATE_DIR/logs/$c.log")
    read -r -a more <<<"$(local_data_of "$c")"
    paths+=("${more[@]}")
  done
  if ((!yes)); then
    [[ -t 0 ]] || usage_error "reset deletes ${paths[*]}; pass --yes to confirm without a terminal"
    printf 'Stop and delete: %s\nContinue? [y/N] ' "${paths[*]}"
    read -r answer
    [[ $answer == [yY]* ]] || { say "Nothing changed."; return 0; }
  fi
  for c in "${SELECTED[@]}"; do
    stop_component "$c"
    rm -f "$LOGS/$c.log"
    read -r -a more <<<"$(local_data_of "$c")"
    for arg in "${more[@]}"; do rm -rf "${ROOT:?}/$arg"; done
    say "$c: reset"
  done
}

cmd_build() {
  [[ $# -eq 0 ]] || usage_error "build takes no arguments"
  need_deps
  say "Building the packages (pnpm build)…"
  pnpm build
  say "Building the docs site and Storybook (pnpm build:apps)…"
  pnpm build:apps
  say "Built: packages/*/dist, apps/docs/dist (static docs site, any sub-path), apps/storybook/storybook-static"
}

run_playwright_docker() {
  command -v docker >/dev/null 2>&1 || die "Docker is required for the browser tests (the pinned Playwright image)"
  need_deps
  # Same image as CI, so browsers, fonts and visual baselines match exactly.
  exec docker run --rm --ipc=host \
    --name "$PROJECT-$DEPLOY_NAME-e2e-$$" \
    --label "deploy.project=$PROJECT" --label "deploy.name=$DEPLOY_NAME" \
    --user "$(id -u):$(id -g)" -e HOME=/tmp -e CI="${CI:-}" \
    -v "$ROOT":/work -w /work "$DEPLOY_PLAYWRIGHT_IMAGE" \
    npx playwright test "$@"
}

cmd_test() {
  case ${1:-} in
    "")
      need_deps
      pnpm format:check
      pnpm check
      ;;
    --e2e) shift && run_playwright_docker "$@" ;;
    --visual) shift && run_playwright_docker --grep @visual "$@" ;;
    *) usage_error "unknown option '$1' for test (use --e2e or --visual)" ;;
  esac
}

cmd_switch() {
  local ref=${1:-} from old_lock new_lock c running=()
  [[ $# -eq 1 && -n $ref ]] || usage_error "usage: ./deploy.sh switch <branch|tag|commit|->"
  if [[ $ref == - ]]; then
    ref=$(state_get previous)
    [[ -n $ref ]] || usage_error "no previous ref recorded in $DEPLOY_STATE_DIR/state"
  fi
  [[ -z $(git status --porcelain --untracked-files=no) ]] ||
    die "the working tree has local changes; commit or stash them first"
  if ! git rev-parse -q --verify "$ref^{commit}" >/dev/null && ! git rev-parse -q --verify "origin/$ref^{commit}" >/dev/null; then
    say "Fetching origin…"
    git fetch --quiet --tags origin || true
    git rev-parse -q --verify "$ref^{commit}" >/dev/null || git rev-parse -q --verify "origin/$ref^{commit}" >/dev/null ||
      usage_error "unknown ref '$ref'"
  fi
  from=$(current_ref)
  old_lock=$(git rev-parse -q --verify HEAD:pnpm-lock.yaml || true)
  for c in "${COMPONENTS[@]}"; do
    if pid_of "$c" >/dev/null; then running+=("$c") && stop_component "$c"; fi
  done
  if git show-ref -q --verify "refs/heads/$ref" || git show-ref -q --verify "refs/remotes/origin/$ref"; then
    git switch --quiet "$ref" || die "git switch $ref failed"
  else
    git switch --quiet --detach "$ref" || die "git switch --detach $ref failed"
  fi
  state_set_refs "$(current_ref)" "$from"
  say "Switched: $from → $(current_ref)"
  need_node
  new_lock=$(git rev-parse -q --verify HEAD:pnpm-lock.yaml || true)
  if [[ $new_lock != "$old_lock" || ! -f $ROOT/node_modules/.modules.yaml ]]; then
    say "The lockfile changed: pnpm install --frozen-lockfile"
    pnpm install --frozen-lockfile
  fi
  if [[ $DEPLOY_SKIP_BUILD == 1 ]]; then say "Build skipped (DEPLOY_SKIP_BUILD=1)"; else cmd_build; fi
  ((${#running[@]})) || running=("$DEFAULT_COMPONENT")
  local rc=0
  for c in "${running[@]}"; do start_component "$c" || rc=1; done
  print_status || true
  return "$rc"
}

cmd_config() {
  local v value names=() seen
  names=(DEPLOY_STATE_DIR DEPLOY_PORT_DOCS DEPLOY_PORT_STORYBOOK DEPLOY_DOCS DEPLOY_STORYBOOK
    DEPLOY_UP_TIMEOUT DEPLOY_SKIP_BUILD DEPLOY_NAME DEPLOY_PLAYWRIGHT_IMAGE)
  for v in $(compgen -v DEPLOY_); do
    seen=0
    for value in "${names[@]}"; do [[ $value == "$v" ]] && seen=1; done
    ((seen)) || [[ $v == DEPLOY_ENV_FILE ]] || names+=("$v")
  done
  if [[ -f $DEPLOY_ENV_FILE ]]; then say "# deploy.env: $DEPLOY_ENV_FILE"; else say "# deploy.env: not present (defaults + environment)"; fi
  for v in "${names[@]}"; do
    value=${!v:-}
    case $v in *TOKEN* | *SECRET* | *PASSWORD* | *KEY*) [[ -z $value ]] || value='***' ;; esac
    printf '%s=%s\n' "$v" "$value"
  done
  say "# root: $ROOT"
  say "# state: $STATE (pids/, logs/, state)"
  say "# docs: $(url_of docs)   storybook: $(url_of storybook)"
}

cmd_seed() {
  not_applicable "Jafari Charts has no runtime data to $1: the sample datasets of the docs site, playground and Storybook are part of their source code (apps/docs/src, apps/storybook/stories) and are always there."
}

cmd_server() {
  not_applicable "Jafari Charts has no server form: the packages are published to npm by pushing a vX.Y.Z tag (see DEVELOPMENT.md, Releasing) and the docs site is not deployed anywhere. './deploy.sh build' produces the static site in apps/docs/dist."
}

main() {
  local name=${1:-help}
  [[ $# -eq 0 ]] || shift
  case $name in
    help | -h | --help) cmd_help ;;
    doctor) cmd_doctor ;;
    up) cmd_up "$@" ;;
    down) cmd_down "$@" ;;
    restart) cmd_restart "$@" ;;
    status)
      [[ $# -eq 0 ]] || usage_error "status takes no arguments"
      print_status
      ;;
    logs) cmd_logs "$@" ;;
    reset) cmd_reset "$@" ;;
    build) cmd_build "$@" ;;
    test) cmd_test "$@" ;;
    switch) cmd_switch "$@" ;;
    config) cmd_config ;;
    seed | unseed) cmd_seed "$name" ;;
    server) cmd_server ;;
    *) usage_error "unknown command '$name'" ;;
  esac
}

main "$@"
exit $?
