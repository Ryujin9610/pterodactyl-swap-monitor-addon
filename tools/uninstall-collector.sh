#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
export LC_ALL=C
unset PYTHONOPTIMIZE
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
PANEL=${1:?Specify Panel private IPv4 address}
MODE=${2:---dry-run}
[[ $# -le 2 && ( "$MODE" == "--dry-run" || "$MODE" == "--apply" ) ]] || { echo "Usage: $0 PANEL_IP [--dry-run|--apply]"; exit 1; }
DIR=/etc/server-swap-monitor
APP=/opt/server-swap-monitor
UNIT=/etc/systemd/system/server-swap-monitor.service
SERVICE=server-swap-monitor.service
BACKUP_ROOT=/root/server-swap-monitor-uninstall-backups
for cmd in python3 systemctl ufw flock tar sha256sum stat grep; do command -v "$cmd" >/dev/null || { echo "Missing dependency: $cmd"; exit 1; }; done
exec 9>/run/lock/server-swap-monitor-upgrade.lock
flock -n 9 || { echo "Another collector maintenance operation is running"; exit 1; }
for p in "$DIR" "$APP"; do [[ -d "$p" && ! -L "$p" ]] || { echo "Missing or invalid directory: $p"; exit 1; }; done
for p in "$UNIT" "$APP/collector.py" "$DIR/server-swap-monitor.env"; do [[ -f "$p" && ! -L "$p" ]] || { echo "Missing or invalid file: $p"; exit 1; }; done
[[ $(stat -c "%u:%a" "$DIR/server-swap-monitor.env") == "0:600" ]] || exit 1
grep -Fxq "ExecStart=/usr/bin/python3 $APP/collector.py" "$UNIT" || { echo "Unexpected service definition"; exit 1; }
grep -Fxq "EnvironmentFile=$DIR/server-swap-monitor.env" "$UNIT" || { echo "Unexpected service environment"; exit 1; }
source "$DIR/server-swap-monitor.env"
[[ $SWAPMON_PORT == 8787 && $SWAPMON_TOKEN =~ ^[a-f0-9]{64}$ ]] || exit 1
python3 -c "import ipaddress,sys; a,b=map(ipaddress.IPv4Address,sys.argv[1:]); nets=[ipaddress.IPv4Network(n) for n in (\"10.0.0.0/8\",\"172.16.0.0/12\",\"192.168.0.0/16\")]; assert a!=b and all(any(x in n for n in nets) for x in (a,b))" "$PANEL" "$SWAPMON_BIND"
if [[ -e "$DIR/panel-ip" ]]; then [[ -f "$DIR/panel-ip" && ! -L "$DIR/panel-ip" && $(cat "$DIR/panel-ip") == "$PANEL" ]] || { echo "Panel IP mismatch"; exit 1; }; fi
[[ $(systemctl show "$SERVICE" -p FragmentPath --value) == "$UNIT" ]] || { echo "Unexpected loaded systemd unit"; exit 1; }
ufw status | grep -q "^Status: active" || { echo "UFW is not active"; exit 1; }
RULE="ufw allow from $PANEL to $SWAPMON_BIND port 8787 proto tcp"
ufw show added | grep -Fxq "$RULE" || ufw show added | grep -Fxq "$RULE comment 'Server Swap Monitor Panel'" || { echo "Exact collector firewall rule not found; manual review required"; exit 1; }
echo "Collector address: $SWAPMON_BIND"
echo "Panel address: $PANEL"
echo "Collector service: $SERVICE"
echo "Backup destination: $BACKUP_ROOT"
echo "Firewall rule to remove: $RULE"
if [[ $MODE == "--dry-run" ]]; then echo "Dry run completed; no installation files or services changed."; exit 0; fi
[[ ! -L "$BACKUP_ROOT" ]] || exit 1
install -d -m 0700 "$BACKUP_ROOT"
[[ $(stat -c "%u:%a" "$BACKUP_ROOT") == "0:700" ]] || exit 1
BACKUP=$(mktemp -d "$BACKUP_ROOT/uninstall.XXXXXXXX")
tar -czf "$BACKUP/collector.tar.gz" -C / "${DIR#/}" "${APP#/}" "${UNIT#/}"
chmod 0600 "$BACKUP/collector.tar.gz"
(cd "$BACKUP" && sha256sum collector.tar.gz > SHA256SUMS && sha256sum -c SHA256SUMS && tar -tzf collector.tar.gz >/dev/null)
echo "Verified backup: $BACKUP"
systemctl disable --now "$SERVICE"
if systemctl is-active --quiet "$SERVICE"; then echo "Collector remains active; refusing removal"; exit 1; fi
ufw --force delete allow from "$PANEL" to "$SWAPMON_BIND" port 8787 proto tcp
rm -f -- "$UNIT"
systemctl daemon-reload
mv -T -- "$APP" "$BACKUP/application"
mv -T -- "$DIR" "$BACKUP/configuration"
echo "Collector uninstallation completed."
echo "Protected recovery files retained at $BACKUP"
