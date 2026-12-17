#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
unset PYTHONOPTIMIZE
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
IP=${1:?Specify collector IPv4 address}
PANEL=${2:?Specify Panel IPv4 address}
for cmd in python3 openssl docker systemctl ufw curl ip ss install grep stat systemd-analyze; do command -v "$cmd" >/dev/null || { echo "Missing dependency: $cmd"; exit 1; }; done
python3 -c "import ipaddress,sys; a,b=map(ipaddress.IPv4Address,sys.argv[1:]); nets=[ipaddress.IPv4Network(n) for n in (\"10.0.0.0/8\",\"172.16.0.0/12\",\"192.168.0.0/16\")]; assert a!=b and all(any(x in n for n in nets) for x in (a,b))" "$IP" "$PANEL"
ip -j -4 addr | python3 -c "import json,sys; assert any(a.get(\"local\")==sys.argv[1] for i in json.load(sys.stdin) for a in i.get(\"addr_info\",[]))" "$IP"
systemctl is-active --quiet docker
[[ $(docker info --format "{{.CgroupVersion}}") == 2 ]] || { echo "Cgroup v2 required"; exit 1; }
[[ $(stat -fc %T /sys/fs/cgroup) == cgroup2fs ]] || exit 1
[[ -z $(ss -H -lnt "sport = :8787") ]] || { echo "Port 8787 already occupied"; exit 1; }
for p in /opt/server-swap-monitor /etc/server-swap-monitor /etc/systemd/system/server-swap-monitor.service; do [[ ! -e "$p" && ! -L "$p" ]] || { echo "Existing installation: $p"; exit 1; }; done
ufw status verbose | grep -q "^Status: active" || { echo "Active UFW required"; exit 1; }
ufw status verbose | grep -q "Default: deny (incoming)" || { echo "Default deny incoming firewall policy required"; exit 1; }
if ufw status numbered | grep -Eq "(^|[^0-9])8787([^0-9]|$)"; then echo "Existing firewall rule references port 8787"; exit 1; fi
echo "All collector prerequisites passed."
