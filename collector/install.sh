#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
IP=${1:?Specify collector IPv4 address}
PANEL=${2:?Specify Panel IPv4 address}
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
DIR=/etc/server-swap-monitor
APP=/opt/server-swap-monitor
UNIT=/etc/systemd/system/server-swap-monitor.service
for f in collector.py server-swap-monitor.service generate-credentials.sh preflight.sh verify.sh; do [[ -f "$BASE/$f" && ! -L "$BASE/$f" ]] || { echo "Missing or invalid package file: $f"; exit 1; }; done
bash "$BASE/preflight.sh" "$IP" "$PANEL"
FW=0
SERVICE=0
APP_CREATED=0
CREDENTIALS=0
rollback() {
  rc=$?
  trap - EXIT
  set +e
  if [[ $rc -ne 0 ]]; then
    echo "Installation failed; attempting rollback." >&2
    if [[ $SERVICE -eq 1 ]]; then systemctl disable --now server-swap-monitor.service || true; rm -f "$UNIT"; systemctl daemon-reload || true; fi
    if [[ $FW -eq 1 ]]; then ufw --force delete allow from "$PANEL" to "$IP" port 8787 proto tcp || true; fi
    if [[ $APP_CREATED -eq 1 ]]; then rm -rf -- "$APP"; fi
    if [[ $CREDENTIALS -eq 1 ]]; then rm -rf -- "$DIR"; fi
  fi
  exit "$rc"
}
trap rollback EXIT
trap "exit 130" INT
trap "exit 143" TERM
CREDENTIALS=1
bash "$BASE/generate-credentials.sh" "$IP"
mkdir -m 0755 "$APP"
APP_CREATED=1
install -m 0644 "$BASE/collector.py" "$APP/collector.py"
python3 -m py_compile "$APP/collector.py"
SERVICE=1
install -m 0644 "$BASE/server-swap-monitor.service" "$UNIT"
systemd-analyze verify "$UNIT"
ufw allow from "$PANEL" to "$IP" port 8787 proto tcp comment "Server Swap Monitor Panel"
FW=1
printf "%s\n" "$PANEL" > "$DIR/panel-ip"
systemctl daemon-reload
systemctl enable --now server-swap-monitor.service
bash "$BASE/verify.sh" 0.2.0
trap - EXIT INT TERM
echo "Collector installation completed successfully."
