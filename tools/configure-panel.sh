#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
unset PYTHONOPTIMIZE
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
command -v flock >/dev/null || { echo "Missing dependency: flock"; exit 1; }
exec 9>/run/lock/server-swap-monitor-panel.lock
flock -n 9 || { echo "Another collector registration is running"; exit 1; }
ID=${1:?Specify database node ID}
NAME=${2:?Specify expected node name}
IP=${3:?Specify collector IPv4 address}
SSH_USER=${4:-root}
[[ $SSH_USER =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]] || { echo "Invalid SSH username"; exit 1; }
[[ $ID =~ ^[1-9][0-9]*$ ]] || exit 1
[[ -n "$NAME" ]] || exit 1
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
python3 -c "import ipaddress,sys; a=ipaddress.IPv4Address(sys.argv[1]); assert any(a in ipaddress.IPv4Network(n) for n in (\"10.0.0.0/8\",\"172.16.0.0/12\",\"192.168.0.0/16\"))" "$IP"
export SWAPMON_NODE_ID=$ID SWAPMON_NODE_NAME=$NAME SWAPMON_NODE_IP=$IP
CA=/etc/server-swap-monitor/certs/node-$ID-ca.crt
[[ ! -e "$CA" && ! -L "$CA" ]] || { echo "Existing CA certificate; refusing to overwrite"; exit 1; }
cd /var/www/pterodactyl
SWAPMON_MODE=check php "$BASE/configure-panel.php"
EXPECTED_UUID=$(SWAPMON_MODE=uuid php "$BASE/configure-panel.php")
REMOTE_UUID=$(ssh -o StrictHostKeyChecking=yes "$SSH_USER@$IP" "grep -E \"^uuid:\" /etc/pterodactyl/config.yml | cut -d: -f2 | tr -d \"[:space:]\"")
[[ $EXPECTED_UUID =~ ^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$ && $REMOTE_UUID == "$EXPECTED_UUID" ]] || { echo "Remote Wings UUID mismatch; refusing registration"; exit 1; }
echo "Remote Wings UUID verified: $REMOTE_UUID"
export SWAPMON_REMOTE_UUID="$REMOTE_UUID"
TMP=$(mktemp -d)
trap "rm -rf -- \"$TMP\"" EXIT
scp -o StrictHostKeyChecking=yes "$SSH_USER@$IP:/etc/server-swap-monitor/ca.crt" "$TMP/ca.crt"
TOKEN=$(ssh -o StrictHostKeyChecking=yes "$SSH_USER@$IP" "sed -n s/^SWAPMON_TOKEN=//p /etc/server-swap-monitor/server-swap-monitor.env")
[[ $TOKEN =~ ^[a-f0-9]{64}$ ]] || { echo "Invalid collector token"; exit 1; }
openssl x509 -in "$TMP/ca.crt" -noout -checkend 0
URL=https://$IP:8787
CODE=$(curl --noproxy "*" --cacert "$TMP/ca.crt" --connect-timeout 3 --max-time 10 --silent --show-error --output /dev/null --write-out "%{http_code}" "$URL/health")
[[ $CODE == 401 ]] || { echo "Unauthorized request rejection failed"; exit 1; }
printf "header = \"Authorization: Bearer %s\"\n" "$TOKEN" | curl --config - --noproxy "*" --cacert "$TMP/ca.crt" --connect-timeout 3 --max-time 10 --silent --show-error --fail "$URL/health" | python3 -c "import json,sys; assert json.load(sys.stdin).get(\"ok\") is True"
echo "Remote TLS and authentication verified."
install -d -m 0755 /etc/server-swap-monitor/certs
install -m 0644 "$TMP/ca.crt" "$CA"
if ! printf "%s\n" "$TOKEN" | SWAPMON_MODE=configure php "$BASE/configure-panel.php"; then
    rm -f -- "$CA"
    echo "Panel registration failed; installed CA removed." >&2
    exit 1
fi
unset TOKEN
echo "Node $NAME (database ID $ID) registered successfully."
