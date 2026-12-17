<?php
declare(strict_types=1);
require __DIR__ . "/bootstrap.php";
require dirname(__DIR__, 2) . "/src/Services/CollectorClient.php";
use Illuminate\Support\Facades\Http;
use ServerSwapMonitor\Services\CollectorClient;
Http::preventStrayRequests();
$client = new CollectorClient();
$method = new ReflectionMethod($client, "fetchMetrics");
$uuid = "11111111-2222-4333-8444-555555555555";
$base = ["server_uuid" => $uuid, "source" => "cgroup-v2", "memory" => ["used_bytes" => 4096, "limit_bytes" => 8192], "swap" => ["used_bytes" => 1024, "limit_bytes" => null]];
$working = $base;
$working["memory"] += ["raw_used_bytes" => 6144, "inactive_file_bytes" => 2048, "accounting" => "working-set"];
$passed = 0;
$failed = 0;
function check(string $name, bool $condition): void {
    global $passed, $failed;
    echo ($condition ? "PASS" : "FAIL") . " " . $name . PHP_EOL;
    if ($condition) { $passed++; } else { $failed++; }
}
function collectTest(array $payload, int $status = 200): array {
    global $client, $method, $uuid;
    Http::swap(new \Illuminate\Http\Client\Factory());
    Http::preventStrayRequests();
    Http::fake(["https://192.168.100.30:8787/v1/servers/" . $uuid => Http::response($payload, $status)]);
    return $method->invoke($client, "192.168.100.30", 8787, str_repeat("a", 64), "/unused-test-ca.crt", $uuid);
}
$result = collectTest($base);
check("Legacy collector accepted", $result["status"] === "ok");
check("Legacy accounting identified", ($result["memory"]["accounting"] ?? null) === "raw");
check("Legacy raw memory preserved", ($result["memory"]["raw_used_bytes"] ?? null) === 4096);
check("Legacy inactive cache unavailable", array_key_exists("inactive_file_bytes", $result["memory"] ?? []) && $result["memory"]["inactive_file_bytes"] === null);
$result = collectTest($working);
check("Working-set collector accepted", $result["status"] === "ok");
check("Working-set accounting preserved", ($result["memory"]["accounting"] ?? null) === "working-set");
check("Raw memory preserved", ($result["memory"]["raw_used_bytes"] ?? null) === 6144);
check("Inactive cache preserved", ($result["memory"]["inactive_file_bytes"] ?? null) === 2048);
check("Unlimited swap preserved", array_key_exists("limit_bytes", $result["swap"] ?? []) && $result["swap"]["limit_bytes"] === null);
check("Measurement timestamp present", is_int($result["timestamp"] ?? null));
$bad = $base; $bad["server_uuid"] = "incorrect"; check("Incorrect UUID rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; $bad["source"] = "cgroup-v1"; check("Incorrect source rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; $bad["memory"]["used_bytes"] = -1; check("Negative memory rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; $bad["memory"]["limit_bytes"] = "8192"; check("Invalid limit rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; unset($bad["swap"]); check("Missing swap rejected", collectTest($bad)["status"] === "unavailable");
$bad = $working; $bad["memory"]["raw_used_bytes"] = 9999; check("Incorrect accounting rejected", collectTest($bad)["status"] === "unavailable");
check("HTTP 404 handled", collectTest([], 404)["status"] === "not_running");
check("HTTP 401 handled", collectTest([], 401)["status"] === "unavailable");
check("HTTP 500 handled", collectTest([], 500)["status"] === "unavailable");
$zero = $working; $zero["swap"] = ["used_bytes" => 0, "limit_bytes" => 0]; $result = collectTest($zero); check("Disabled swap accepted", $result["status"] === "ok" && $result["swap"]["limit_bytes"] === 0);
$unlimited = $working; $unlimited["memory"]["limit_bytes"] = null; $result = collectTest($unlimited); check("Unlimited RAM accepted", $result["status"] === "ok" && $result["memory"]["limit_bytes"] === null);
$ipMethod = new ReflectionMethod($client, "isPrivateIpv4");
foreach (["10.0.0.1", "172.16.0.1", "172.31.255.254", "192.168.100.20"] as $ip) { check("Private IPv4 accepted: " . $ip, $ipMethod->invoke($client, $ip) === true); }
foreach (["127.0.0.1", "8.8.8.8", "169.254.169.254", "172.15.0.1", "172.32.0.1", "0.0.0.0", "::1", "localhost", "192.168.100.999", "192.168.100.20:8787"] as $ip) { check("Invalid collector address rejected: " . $ip, $ipMethod->invoke($client, $ip) === false); }
$bad = $base; $bad["memory"] = "invalid"; check("Malformed memory rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; $bad["swap"]["used_bytes"] = -1; check("Negative swap rejected", collectTest($bad)["status"] === "unavailable");
$bad = $base; unset($bad["memory"]["limit_bytes"]); check("Missing memory limit rejected", collectTest($bad)["status"] === "unavailable");
$bad = $working; $bad["memory"]["accounting"] = "unknown"; check("Unknown accounting rejected", collectTest($bad)["status"] === "unavailable");
$bad = $working; unset($bad["memory"]["inactive_file_bytes"]); check("Incomplete accounting rejected", collectTest($bad)["status"] === "unavailable");
$bad = $working; $bad["memory"]["inactive_file_bytes"] = -1; check("Negative inactive cache rejected", collectTest($bad)["status"] === "unavailable");
check("HTTP redirect rejected", collectTest([], 302)["status"] === "unavailable");
$ageMethod = new ReflectionMethod($client, "withMeasurementAge");
$sample = collectTest($working);
check("Collection start timestamp present", is_int($sample["collection_started_at_ms"] ?? null));
$sample["collection_started_at_ms"] = 100000;
$fresh = $ageMethod->invoke($client, $sample, 100000);
check("Fresh measurement accepted", $fresh["status"] === "ok");
check("Fresh measurement age is zero", ($fresh["measurement_age_ms"] ?? null) === 0);
$cached = $ageMethod->invoke($client, $sample, 105000);
check("Cached measurement age increases", ($cached["measurement_age_ms"] ?? null) === 5000);
check("Original measurement timestamp preserved", $cached["timestamp"] === $sample["timestamp"]);
check("Internal collection timestamp removed", !array_key_exists("collection_started_at_ms", $cached));
check("Memory measurement preserved", $cached["memory"] === $sample["memory"]);
check("Swap measurement preserved", $cached["swap"] === $sample["swap"]);
$boundary = $ageMethod->invoke($client, $sample, 130000);
check("Maximum allowed age accepted", $boundary["status"] === "ok" && $boundary["measurement_age_ms"] === 30000);
check("Expired measurement rejected", $ageMethod->invoke($client, $sample, 130001)["status"] === "unavailable");
check("Future collection timestamp rejected", $ageMethod->invoke($client, $sample, 99999)["status"] === "unavailable");
$bad = $sample; unset($bad["collection_started_at_ms"]);
check("Missing collection timestamp rejected", $ageMethod->invoke($client, $bad, 100000)["status"] === "unavailable");
foreach ([0, -1, "100000", 100000.5, null] as $invalid) {
    $bad = $sample; $bad["collection_started_at_ms"] = $invalid;
    check("Invalid collection timestamp rejected: " . var_export($invalid, true), $ageMethod->invoke($client, $bad, 100000)["status"] === "unavailable");
}
foreach (["disabled", "misconfigured", "not_running", "unavailable"] as $status) {
    check("Non-success status preserved: " . $status, $ageMethod->invoke($client, ["status" => $status], 100000) === ["status" => $status]);
}

$isolatedCache = new \Illuminate\Cache\Repository(new \Illuminate\Cache\ArrayStore());
$fetchCount = 0;
$cacheKey = "server-swap-monitor-isolated-test";
$fetch = function () use (&$fetchCount, $sample): array {
    $fetchCount++;
    return $sample;
};
$first = $isolatedCache->remember($cacheKey, 5, $fetch);
check("Cache initially fetches measurement", $fetchCount === 1);
$second = $isolatedCache->remember($cacheKey, 5, $fetch);
check("Cache reuses existing measurement", $fetchCount === 1);
check("Cached measurement remains identical", $first === $second);
$firstAge = $ageMethod->invoke($client, $first, 101000);
$secondAge = $ageMethod->invoke($client, $second, 104000);
check("Cached response age increases independently", $firstAge["measurement_age_ms"] === 1000 && $secondAge["measurement_age_ms"] === 4000);
check("Cached response retains original collection start", $isolatedCache->get($cacheKey)["collection_started_at_ms"] === 100000);
sleep(6);
check("Cache entry expires after TTL", !$isolatedCache->has($cacheKey));
$isolatedCache->remember($cacheKey, 5, $fetch);
check("Expired cache triggers new collection", $fetchCount === 2);
$isolatedCache->forget($cacheKey);
check("Isolated cache cleanup successful", !$isolatedCache->has($cacheKey));

echo PHP_EOL . "$passed passed, $failed failed" . PHP_EOL;
exit($failed > 0 ? 1 : 0);
