<?php
declare(strict_types=1);
require "/var/www/pterodactyl/vendor/autoload.php";
$app = require "/var/www/pterodactyl/bootstrap/app.php";
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
try {
    $id = (int) getenv("SWAPMON_NODE_ID");
    $name = (string) getenv("SWAPMON_NODE_NAME");
    $ip = (string) getenv("SWAPMON_NODE_IP");
    $mode = (string) getenv("SWAPMON_MODE");
    $node = \Pterodactyl\Models\Node::findOrFail($id);
    if ($node->name !== $name) { throw new \RuntimeException("Node name mismatch"); }
    $settings = \Pterodactyl\Facades\Extensions::settings("server-swap-monitor")->fields($node);
    $check = function () use ($settings) {
        if (filter_var($settings->get("enabled", false), FILTER_VALIDATE_BOOLEAN) || $settings->get("collector_ip") || $settings->get("collector_port") || $settings->get("collector_token")) { throw new \RuntimeException("Existing collector configuration; refusing to overwrite"); }
    };
    $check();
    if ($mode === "uuid") { echo $node->uuid . PHP_EOL; exit(0); }
    if ($mode === "check") { echo "Panel node identity and configuration verified.\n"; exit(0); }
    if ($mode !== "configure") { throw new \RuntimeException("Invalid configuration mode"); }
    if ((string) getenv("SWAPMON_REMOTE_UUID") !== $node->uuid) { throw new \RuntimeException("Remote Wings UUID mismatch; refusing configuration"); }
    $token = trim(stream_get_contents(STDIN));
    if (!preg_match("/^[a-f0-9]{64}$/D", $token)) { throw new \RuntimeException("Invalid collector token"); }
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { throw new \RuntimeException("Invalid collector IPv4 address"); }
    if (!is_readable("/etc/server-swap-monitor/certs/node-" . $id . "-ca.crt")) { throw new \RuntimeException("Collector CA certificate missing"); }
    \Illuminate\Support\Facades\DB::transaction(function () use ($settings, $check, $ip, $token) {
        $check();
        $settings->set("collector_ip", $ip);
        $settings->set("collector_port", 8787);
        $settings->setSecret("collector_token", $token);
        $settings->set("enabled", true);
    });
    echo "Panel collector configuration saved successfully.\n";
} catch (\Throwable $e) {
    fwrite(STDERR, "Panel configuration failed (" . get_class($e) . ").\n");
    exit(1);
}
