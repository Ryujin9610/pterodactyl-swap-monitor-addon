<?php
declare(strict_types=1);
umask(0077);
if (PHP_SAPI !== "cli" || !function_exists("posix_geteuid") || posix_geteuid() !== 0) { fwrite(STDERR, "Run as root using PHP CLI.\n"); exit(1); }
$id = $argv[1] ?? "";
$name = $argv[2] ?? "";
$uuid = $argv[3] ?? "";
$mode = $argv[4] ?? "--dry-run";
if ($argc < 4 || $argc > 5 || !ctype_digit($id) || (int)$id < 1 || $name === "" || !preg_match("/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/D", $uuid) || !in_array($mode, ["--dry-run", "--apply"], true)) { fwrite(STDERR, "Usage: php unregister-node.php NODE_ID NODE_NAME NODE_UUID [--dry-run|--apply]\n"); exit(1); }
$panel = "/var/www/pterodactyl";
require $panel . "/vendor/autoload.php";
$app = require $panel . "/bootstrap/app.php";
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$keys = ["enabled", "collector_ip", "collector_port", "collector_token"];
$ca = "/etc/server-swap-monitor/certs/node-" . (int)$id . "-ca.crt";
$backup = null;
$moved = false;
$committed = false;
try {
    $node = \Pterodactyl\Models\Node::findOrFail((int)$id);
    if ($node->name !== $name || $node->uuid !== $uuid) { throw new \RuntimeException("Node identity mismatch"); }
    $settings = \Pterodactyl\Facades\Extensions::settings("server-swap-monitor")->fields($node);
    $values = array_intersect_key($settings->all(), array_flip($keys));
    if ($values === [] && !file_exists($ca) && !is_link($ca)) { throw new \RuntimeException("Node is not registered with Server Swap Monitor"); }
    if (is_link($ca) || (file_exists($ca) && !is_file($ca))) { throw new \RuntimeException("Invalid CA certificate path"); }
    echo "Node ID: " . $node->id . PHP_EOL;
    echo "Node name: " . $node->name . PHP_EOL;
    echo "Node UUID: " . $node->uuid . PHP_EOL;
    echo "Extension settings present: " . count($values) . PHP_EOL;
    echo "CA certificate present: " . (is_file($ca) ? "yes" : "no") . PHP_EOL;
    if ($mode === "--dry-run") { echo "Dry run completed; no settings or certificates changed." . PHP_EOL; exit(0); }
    $root = "/root/server-swap-monitor-unregister-backups";
    if (is_link($root) || (!is_dir($root) && !mkdir($root, 0700))) { throw new \RuntimeException("Cannot create protected backup directory"); }
    if (fileowner($root) !== 0 || (fileperms($root) & 0777) !== 0700) { throw new \RuntimeException("Unsafe backup directory permissions"); }
    $backup = $root . "/node-" . (int)$id . "-" . bin2hex(random_bytes(8));
    if (!mkdir($backup, 0700)) { throw new \RuntimeException("Cannot create backup"); }
    \Illuminate\Support\Facades\DB::transaction(function () use ($id, $name, $uuid, $keys, $ca, $backup, &$moved) {
        $node = \Pterodactyl\Models\Node::query()->lockForUpdate()->findOrFail((int)$id);
        if ($node->name !== $name || $node->uuid !== $uuid) { throw new \RuntimeException("Node identity changed"); }
        $s = \Pterodactyl\Facades\Extensions::settings("server-swap-monitor")->fields($node);
        $values = array_intersect_key($s->all(), array_flip($keys));
        $payload = \Illuminate\Support\Facades\Crypt::encryptString(json_encode(["node_id" => (int)$id, "node_name" => $name, "node_uuid" => $uuid, "settings" => $values], JSON_THROW_ON_ERROR));
        if (file_put_contents($backup . "/settings.encrypted", $payload, LOCK_EX) !== strlen($payload)) { throw new \RuntimeException("Settings backup failed"); }
        chmod($backup . "/settings.encrypted", 0600);
        if (is_file($ca)) {
            if (!copy($ca, $backup . "/ca.crt") || hash_file("sha256", $ca) !== hash_file("sha256", $backup . "/ca.crt")) { throw new \RuntimeException("CA backup failed"); }
            chmod($backup . "/ca.crt", 0600);
        }
        $s->set("enabled", false);
        foreach ($keys as $key) { $s->forget($key); }
        if (array_intersect_key($s->all(), array_flip($keys)) !== []) { throw new \RuntimeException("Settings removal verification failed"); }
        if (is_file($ca)) {
            if (!unlink($ca)) { throw new \RuntimeException("CA removal failed"); }
            $moved = true;
        }
    });
    $committed = true;
    echo "Node unregistered from Server Swap Monitor." . PHP_EOL;
    echo "Protected backup: " . $backup . PHP_EOL;
} catch (\Throwable $e) {
    if (!$committed && $moved && $backup !== null && !file_exists($ca)) {
        if (!copy($backup . "/ca.crt", $ca) || !chmod($ca, 0644)) { fwrite(STDERR, "CA recovery failed; inspect protected backup.\n"); exit(2); }
    }
    fwrite(STDERR, "Unregistration refused or failed. Review node identity, configuration and backup state.\n");
    if ($backup !== null) { fwrite(STDERR, "Backup directory: " . $backup . PHP_EOL); }
    exit(1);
}
