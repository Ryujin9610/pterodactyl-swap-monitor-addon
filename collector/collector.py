import os, ssl, json, hmac, subprocess, re, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = os.environ["SWAPMON_TOKEN"]
BIND = os.environ["SWAPMON_BIND"]
PORT = int(os.environ["SWAPMON_PORT"])
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
ROOT = Path("/sys/fs/cgroup").resolve()

def read_metric(path):
    value = path.read_text().strip()
    return None if value == "max" else int(value)

def read_memory(directory):
    raw = read_metric(directory / "memory.current")
    stats = dict(line.split() for line in (directory / "memory.stat").read_text().splitlines())
    inactive = int(stats["inactive_file"])
    if raw is None or raw < 0 or inactive < 0:
        raise ValueError("Invalid memory accounting values")
    return {
        "used_bytes": max(0, raw - inactive),
        "raw_used_bytes": raw,
        "inactive_file_bytes": inactive,
        "limit_bytes": read_metric(directory / "memory.max"),
        "accounting": "working-set",
    }

def collect(uuid=None):
    ids = [uuid] if uuid is not None else subprocess.check_output(["docker", "ps", "-q", "--filter", "label=Service=Pterodactyl", "--filter", "label=ContainerType=server_process"], text=True, timeout=5).split()
    results = []
    for cid in ids:
        try:
            info = json.loads(subprocess.check_output(["docker", "inspect", cid], text=True, timeout=5))[0]
            labels = info["Config"].get("Labels") or {}
            name = info["Name"].lstrip("/")
            if labels.get("Service") != "Pterodactyl" or labels.get("ContainerType") != "server_process" or not UUID.fullmatch(name):
                continue
            pid = int(info["State"]["Pid"])
            if not info["State"]["Running"] or pid <= 0 or (uuid is not None and name != uuid):
                continue
            group = next(line[3:] for line in Path(f"/proc/{pid}/cgroup").read_text().splitlines() if line.startswith("0::"))
            directory = (ROOT / group.lstrip("/")).resolve(strict=True)
            if ROOT not in directory.parents:
                continue
            results.append({"server_uuid": name, "memory": read_memory(directory), "swap": {"used_bytes": read_metric(directory / "memory.swap.current"), "limit_bytes": read_metric(directory / "memory.swap.max")}, "source": "cgroup-v2"})
        except (OSError, ValueError, KeyError, StopIteration, subprocess.SubprocessError):
            continue
    return results

class LimitedHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 16
    slots = threading.BoundedSemaphore(4)

    def get_request(self):
        sock, address = super().get_request()
        sock.settimeout(5)
        return sock, address

    def process_request(self, request, address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except BaseException:
            self.slots.release()
            self.shutdown_request(request)
            raise

    def process_request_thread(self, request, address):
        try:
            with self.tls_context.wrap_socket(request, server_side=True) as secure:
                super().process_request_thread(secure, address)
        except (OSError, ssl.SSLError):
            request.close()
        finally:
            self.slots.release()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def log_request(self, code="-", size="-"):
        print(f"Collector request: status={code}", flush=True)

    def reply(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + TOKEN).encode()):
            return self.reply(401, {"error": "Unauthorized"})
        if self.path == "/health":
            return self.reply(200, {"ok": True, "version": "0.2.0"})
        try:
            if self.path == "/v1/servers":
                return self.reply(200, {"servers": collect()})
            if self.path.startswith("/v1/servers/"):
                uuid = self.path.rsplit("/", 1)[-1]
                if not UUID.fullmatch(uuid):
                    return self.reply(400, {"error": "Invalid UUID"})
                for server in collect(uuid):
                    if server["server_uuid"] == uuid:
                        return self.reply(200, server)
                return self.reply(404, {"error": "Server not found"})
            return self.reply(404, {"error": "Not found"})
        except (OSError, subprocess.SubprocessError):
            return self.reply(503, {"error": "Collector unavailable"})

if len(TOKEN) < 32 or BIND in ("0.0.0.0", "::"):
    raise SystemExit("Unsafe collector configuration")
server = LimitedHTTPServer((BIND, PORT), Handler)
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.minimum_version = ssl.TLSVersion.TLSv1_2
context.load_cert_chain(os.environ["SWAPMON_TLS_CERT"], os.environ["SWAPMON_TLS_KEY"])
server.tls_context = context
print(f"Server Swap Monitor listening on {BIND}:{PORT}", flush=True)
server.serve_forever()
