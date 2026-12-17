#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
export LC_ALL=C
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
APP=/opt/server-swap-monitor
CONF=/etc/server-swap-monitor
SERVICE=server-swap-monitor.service
command -v flock >/dev/null
exec 9>/run/lock/server-swap-monitor-upgrade.lock
flock -n 9 || { echo "Another upgrade is running"; exit 1; }
[[ -d "$APP" && ! -L "$APP" && -d "$CONF" && ! -L "$CONF" ]] || { echo "Existing collector installation not found"; exit 1; }
[[ -f "$APP/collector.py" && ! -L "$APP/collector.py" && -f "$CONF/server-swap-monitor.env" ]] || exit 1
[[ -f "$BASE/collector.py" && ! -L "$BASE/collector.py" && -f "$BASE/verify.sh" ]] || exit 1
systemctl is-active --quiet "$SERVICE"
cd "$BASE"
sha256sum -c SHA256SUMS
python3 -m py_compile "$BASE/collector.py"
bash -n "$BASE/verify.sh"
bash "$BASE/verify.sh"
BACKUP=$(mktemp -d "$APP/backup.XXXXXXXX")
cp -a "$APP/collector.py" "$BACKUP/collector.py"
echo "Previous collector backed up to $BACKUP"
CHANGED=0
rollback() {
    local rc=$?
    trap - EXIT INT TERM
    if [[ $CHANGED -eq 1 ]]; then
        echo "Upgrade failed; restoring previous collector." >&2
        if install -m 0644 "$BACKUP/collector.py" "$APP/collector.py.rollback" && mv -fT "$APP/collector.py.rollback" "$APP/collector.py" && systemctl restart "$SERVICE" && bash "$BASE/verify.sh"; then
            echo "Rollback completed successfully."
        else
            echo "Automatic rollback failed. Backup: $BACKUP" >&2
            exit 2
        fi
    fi
    exit "$rc"
}
trap rollback EXIT
trap "exit 130" INT
trap "exit 143" TERM
CHANGED=1
install -m 0644 "$BASE/collector.py" "$APP/collector.py.new"
mv -fT "$APP/collector.py.new" "$APP/collector.py"
systemctl restart "$SERVICE"
bash "$BASE/verify.sh" 0.2.0
CHANGED=0
trap - EXIT INT TERM
echo "Collector upgrade completed successfully."
echo "Rollback backup retained at $BACKUP"
