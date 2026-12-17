<?php

declare(strict_types=1);

namespace ServerSwapMonitor\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Pterodactyl\Facades\Extensions;
use Pterodactyl\Models\Server;

class CollectorClient
{
    public function metrics(Server $server): array
    {
        $node = $server->node;
        $settings = Extensions::settings("server-swap-monitor")->fields($node);

        if (!filter_var($settings->get("enabled", false), FILTER_VALIDATE_BOOLEAN)) {
            return ["status" => "disabled"];
        }

        $ip = (string) $settings->get("collector_ip", "");
        $port = (int) ($settings->get("collector_port") ?? 8787);
        $token = (string) $settings->get("collector_token", "");
        $ca = "/etc/server-swap-monitor/certs/node-" . $node->id . "-ca.crt";

        if (!$this->isPrivateIpv4($ip) || $port !== 8787 || !preg_match("/^[a-f0-9]{64}$/D", $token) || !is_readable($ca)) {
            return ["status" => "misconfigured"];
        }

        $uuid = (string) $server->uuid;
        if (!preg_match("/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/D", $uuid)) {
            return ["status" => "unavailable"];
        }

        $key = "server-swap-monitor:v0.3.1:" . $node->id . ":" . $uuid . ":" . hash("sha256", $ip . ":" . $port . ":" . $token);
        $result = Cache::remember($key, 5, fn () => $this->fetchMetrics($ip, $port, $token, $ca, $uuid));
        return $this->withMeasurementAge($result, (int) floor(microtime(true) * 1000));
    }

    private function fetchMetrics(string $ip, int $port, string $token, string $ca, string $uuid): array
    {
        try {
            $startedAt = (int) floor(microtime(true) * 1000);
            $response = Http::acceptJson()
                ->withToken($token)
                ->connectTimeout(2)
                ->timeout(5)
                ->withOptions(["verify" => $ca, "allow_redirects" => false, "proxy" => ""])
                ->get("https://{$ip}:{$port}/v1/servers/{$uuid}");

            if ($response->status() === 404) {
                return ["status" => "not_running"];
            }

            if (!$response->successful()) {
                return ["status" => "unavailable"];
            }

            $data = $response->json();
            if (!is_array($data) || ($data["server_uuid"] ?? null) !== $uuid || ($data["source"] ?? null) !== "cgroup-v2") {
                return ["status" => "unavailable"];
            }

            $result = ["status" => "ok", "source" => "cgroup-v2", "timestamp" => time(), "collection_started_at_ms" => $startedAt];
            foreach (["memory", "swap"] as $metric) {
                if (!is_array($data[$metric] ?? null)) {
                    return ["status" => "unavailable"];
                }
                $used = $data[$metric]["used_bytes"] ?? null;
                $limit = $data[$metric]["limit_bytes"] ?? null;
                if (!is_int($used) || $used < 0 || !array_key_exists("limit_bytes", $data[$metric] ?? []) || ($limit !== null && (!is_int($limit) || $limit < 0))) {
                    return ["status" => "unavailable"];
                }
                $result[$metric] = ["used_bytes" => $used, "limit_bytes" => $limit];
            }
            $memory = $data["memory"];
            $accounting = $memory["accounting"] ?? null;
            if ($accounting === "working-set") {
                $raw = $memory["raw_used_bytes"] ?? null;
                $inactive = $memory["inactive_file_bytes"] ?? null;
                if (!is_int($raw) || $raw < 0 || !is_int($inactive) || $inactive < 0 || max(0, $raw - $inactive) !== $result["memory"]["used_bytes"]) {
                    return ["status" => "unavailable"];
                }
                $result["memory"]["raw_used_bytes"] = $raw;
                $result["memory"]["inactive_file_bytes"] = $inactive;
                $result["memory"]["accounting"] = "working-set";
            } elseif ($accounting === null && !array_key_exists("raw_used_bytes", $memory) && !array_key_exists("inactive_file_bytes", $memory)) {
                $result["memory"]["raw_used_bytes"] = $result["memory"]["used_bytes"];
                $result["memory"]["inactive_file_bytes"] = null;
                $result["memory"]["accounting"] = "raw";
            } else {
                return ["status" => "unavailable"];
            }

            return $result;
        } catch (\Throwable) {
            return ["status" => "unavailable"];
        }
    }

    private function withMeasurementAge(array $result, int $now): array
    {
        $startedAt = $result["collection_started_at_ms"] ?? null;
        unset($result["collection_started_at_ms"]);
        if (($result["status"] ?? null) !== "ok") {
            return $result;
        }
        if (!is_int($startedAt) || $startedAt <= 0 || $startedAt > $now) {
            return ["status" => "unavailable"];
        }
        $age = $now - $startedAt;
        if ($age > 30000) {
            return ["status" => "unavailable"];
        }
        $result["measurement_age_ms"] = $age;
        return $result;
    }

    private function isPrivateIpv4(string $ip): bool
    {
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            return false;
        }
        $parts = array_map("intval", explode(".", $ip));
        return $parts[0] === 10 || ($parts[0] === 172 && $parts[1] >= 16 && $parts[1] <= 31) || ($parts[0] === 192 && $parts[1] === 168);
    }
}
