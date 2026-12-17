#!/usr/bin/env bash
set -euo pipefail
set +x
EXPECTED_VERSION=${1:-}
unset PYTHONOPTIMIZE
umask 077
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
DIR=/etc/server-swap-monitor
[[ -f "$DIR/server-swap-monitor.env" ]] || { echo "Collector configuration missing"; exit 1; }
source "$DIR/server-swap-monitor.env"
[[ $SWAPMON_TOKEN =~ ^[a-f0-9]{64}$ ]] || { echo "Invalid collector token"; exit 1; }
[[ $SWAPMON_PORT == 8787 ]] || exit 1
systemctl is-active --quiet server-swap-monitor.service
openssl verify -x509_strict -purpose sslserver -verify_ip "$SWAPMON_BIND" -CAfile "$DIR/ca.crt" "$SWAPMON_TLS_CERT"
URL=https://$SWAPMON_BIND:$SWAPMON_PORT
auth_get() { printf "header = \"Authorization: Bearer %s\"\n" "$SWAPMON_TOKEN" | curl --config - --noproxy "*" --silent --show-error --fail --connect-timeout 2 --max-time 10 --cacert "$DIR/ca.crt" "$URL$1"; }
HEALTH=
for attempt in 1 2 3 4 5; do if HEALTH=$(auth_get /health); then break; fi; sleep 2; done
printf "%s\n" "$HEALTH" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d.get("ok") is True; v=d.get("version"); assert v in ("0.1.0","0.2.0"), "Unsupported collector version"; assert not sys.argv[1] or v==sys.argv[1], "Unexpected collector version"; print("Collector version:",v)' "$EXPECTED_VERSION"
EXPECTED_VERSION=$(printf "%s\n" "$HEALTH" | python3 -c 'import json,sys; print(json.load(sys.stdin)["version"])')
echo "Authenticated health check: passed"
CODE=$(curl --noproxy "*" --silent --show-error --output /dev/null --write-out "%{http_code}" --connect-timeout 2 --max-time 5 --cacert "$DIR/ca.crt" "$URL/health")
[[ $CODE == 401 ]] || { echo "Unauthorized request rejection failed"; exit 1; }
echo "Unauthorized request rejection: passed"
auth_get /v1/servers | python3 -c 'import json,sys
d=json.load(sys.stdin)
servers=d.get("servers")
assert isinstance(servers,list)
import subprocess
expected=set(subprocess.check_output(["docker","ps","--filter","label=Service=Pterodactyl","--filter","label=ContainerType=server_process","--format","{{.Names}}"],text=True,timeout=5).split())
reported={server["server_uuid"] for server in servers}
assert expected.issubset(reported), "Missing running containers: "+", ".join(sorted(expected-reported))
for server in servers:
    for name in ("memory","swap"):
        m=server[name]
        assert type(m["used_bytes"]) is int and m["used_bytes"]>=0
        assert m["limit_bytes"] is None or (type(m["limit_bytes"]) is int and m["limit_bytes"]>=0)
    if sys.argv[1]=="0.2.0":
        m=server["memory"]
        assert m["accounting"]=="working-set"
        assert type(m["raw_used_bytes"]) is int and m["raw_used_bytes"]>=0
        assert type(m["inactive_file_bytes"]) is int and m["inactive_file_bytes"]>=0
        assert m["used_bytes"]==max(0,m["raw_used_bytes"]-m["inactive_file_bytes"])
print("Detected running Pterodactyl containers:",len(servers))
if sys.argv[1]=="0.2.0":
    print("Working-set accounting: passed" if servers else "Working-set accounting: no running containers to verify")' "$EXPECTED_VERSION"
echo "Collector verification completed successfully."
