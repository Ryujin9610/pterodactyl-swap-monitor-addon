#!/usr/bin/env bash
set -euo pipefail
unset PYTHONOPTIMIZE
umask 077
[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }
IP=${1:?Specify collector IPv4 address}
python3 -c "import ipaddress,sys; a=ipaddress.IPv4Address(sys.argv[1]); assert any(a in ipaddress.IPv4Network(n) for n in (\"10.0.0.0/8\",\"172.16.0.0/12\",\"192.168.0.0/16\"))" "$IP"
DIR=/etc/server-swap-monitor
[[ ! -e "$DIR" && ! -L "$DIR" ]] || { echo "Configuration already exists; refusing to overwrite"; exit 1; }
mkdir -m 0700 "$DIR"
cd "$DIR"
openssl req -x509 -newkey rsa:3072 -nodes -sha256 -days 3650 -keyout ca.key -out ca.crt -subj "/CN=Server Swap Monitor CA $IP" -addext "basicConstraints=critical,CA:TRUE,pathlen:0" -addext "keyUsage=critical,keyCertSign,cRLSign" -addext "subjectKeyIdentifier=hash"
openssl req -new -newkey rsa:3072 -nodes -sha256 -keyout server.key -out server.csr -subj "/CN=$IP"
printf "%s\n" "basicConstraints=critical,CA:FALSE" "keyUsage=critical,digitalSignature,keyEncipherment" "extendedKeyUsage=serverAuth" "subjectAltName=IP:$IP" "subjectKeyIdentifier=hash" "authorityKeyIdentifier=keyid:always" > server.ext
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out server.crt -days 365 -sha256 -extfile server.ext
openssl verify -x509_strict -purpose sslserver -verify_ip "$IP" -CAfile ca.crt server.crt
TOKEN=$(openssl rand -hex 32)
printf "%s\n" "SWAPMON_TOKEN=$TOKEN" "SWAPMON_BIND=$IP" "SWAPMON_PORT=8787" "SWAPMON_TLS_CERT=$DIR/server.crt" "SWAPMON_TLS_KEY=$DIR/server.key" > server-swap-monitor.env
chmod 0600 ca.key server.key server-swap-monitor.env
chmod 0644 ca.crt server.crt
rm -f server.csr server.ext
echo "Collector credentials generated successfully."
