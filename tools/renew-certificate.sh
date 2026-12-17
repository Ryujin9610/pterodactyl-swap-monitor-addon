#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
export LC_ALL=C
unset PYTHONOPTIMIZE
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
MODE=${1:---dry-run}
[[ $# -le 1 && ( "$MODE" == "--dry-run" || "$MODE" == "--apply" ) ]] || { echo "Usage: $0 [--dry-run|--apply]"; exit 1; }
DIR=/etc/server-swap-monitor
SERVICE=server-swap-monitor.service
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
for cmd in openssl flock systemctl curl python3 install mktemp; do command -v "$cmd" >/dev/null || { echo "Missing dependency: $cmd"; exit 1; }; done
exec 9>/run/lock/server-swap-monitor-upgrade.lock
flock -n 9 || { echo "Another collector maintenance operation is running"; exit 1; }
[[ -d "$DIR" && ! -L "$DIR" ]] || { echo "Collector configuration missing"; exit 1; }
for f in ca.crt ca.key server.crt server.key server-swap-monitor.env; do [[ -f "$DIR/$f" && ! -L "$DIR/$f" ]] || { echo "Missing or invalid file: $f"; exit 1; }; done
[[ $(stat -c "%u:%a" "$DIR/server-swap-monitor.env") == "0:600" ]] || { echo "Unsafe environment file ownership or permissions"; exit 1; }
source "$DIR/server-swap-monitor.env"
[[ $SWAPMON_TOKEN =~ ^[a-f0-9]{64}$ && $SWAPMON_PORT == 8787 ]] || exit 1
[[ $SWAPMON_TLS_CERT == "$DIR/server.crt" && $SWAPMON_TLS_KEY == "$DIR/server.key" ]] || { echo "Unexpected certificate paths"; exit 1; }
python3 -c "import ipaddress,sys; a=ipaddress.IPv4Address(sys.argv[1]); assert any(a in ipaddress.IPv4Network(n) for n in (\"10.0.0.0/8\",\"172.16.0.0/12\",\"192.168.0.0/16\"))" "$SWAPMON_BIND"
openssl x509 -in "$DIR/ca.crt" -noout -checkend 31536000
echo "Current server certificate:"
openssl x509 -in "$DIR/server.crt" -noout -subject -dates
echo "Collector address: $SWAPMON_BIND"
if [[ $MODE == "--dry-run" ]]; then echo "Dry run completed; no certificates or services changed."; exit 0; fi
[[ -f "$BASE/verify.sh" && ! -L "$BASE/verify.sh" ]] || { echo "Trusted verify.sh required beside this tool"; exit 1; }
systemctl is-active --quiet "$SERVICE"
BACKUP=$(mktemp -d "$DIR/renewal-backup.XXXXXXXX")
WORK=$(mktemp -d "$DIR/renewal-work.XXXXXXXX")
CHANGED=0
rollback() {
    local rc=$?
    trap - EXIT INT TERM
    if [[ $CHANGED -eq 1 ]]; then
        echo "Renewal failed; restoring previous certificate and key." >&2
        if install -m 0644 "$BACKUP/server.crt" "$DIR/server.crt" && install -m 0600 "$BACKUP/server.key" "$DIR/server.key" && systemctl restart "$SERVICE" && bash "$BASE/verify.sh"; then
            echo "Rollback verified."
        else
            echo "Rollback verification failed. Backup: $BACKUP" >&2
            exit 2
        fi
    fi
    rm -rf -- "$WORK"
    exit "$rc"
}
trap rollback EXIT
trap "exit 130" INT
trap "exit 143" TERM
cp -a "$DIR/server.crt" "$DIR/server.key" "$BACKUP/"
openssl req -new -newkey rsa:3072 -nodes -sha256 -keyout "$WORK/server.key" -out "$WORK/server.csr" -subj "/CN=$SWAPMON_BIND"
printf "%s\n" "basicConstraints=critical,CA:FALSE" "keyUsage=critical,digitalSignature,keyEncipherment" "extendedKeyUsage=serverAuth" "subjectAltName=IP:$SWAPMON_BIND" "subjectKeyIdentifier=hash" "authorityKeyIdentifier=keyid:always" > "$WORK/server.ext"
openssl x509 -req -in "$WORK/server.csr" -CA "$DIR/ca.crt" -CAkey "$DIR/ca.key" -set_serial "0x$(openssl rand -hex 16)" -out "$WORK/server.crt" -days 365 -sha256 -extfile "$WORK/server.ext"
openssl verify -x509_strict -purpose sslserver -verify_ip "$SWAPMON_BIND" -CAfile "$DIR/ca.crt" "$WORK/server.crt"
openssl x509 -in "$WORK/server.crt" -noout -checkend 2592000
CHANGED=1
install -m 0644 "$WORK/server.crt" "$DIR/server.crt"
install -m 0600 "$WORK/server.key" "$DIR/server.key"
systemctl restart "$SERVICE"
bash "$BASE/verify.sh" 0.2.0
CHANGED=0
echo "Certificate renewal completed successfully."
echo "Previous certificate and key retained at $BACKUP"
openssl x509 -in "$DIR/server.crt" -noout -dates
