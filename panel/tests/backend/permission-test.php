<?php
declare(strict_types=1);
require __DIR__ . "/bootstrap.php";
require dirname(__DIR__, 2) . "/src/Services/CollectorClient.php";
require dirname(__DIR__, 2) . "/src/Http/Controllers/MetricsController.php";
use Illuminate\Http\Request;
use Pterodactyl\Models\Server;
use ServerSwapMonitor\Services\CollectorClient;
use ServerSwapMonitor\Http\Controllers\MetricsController;
use Symfony\Component\HttpKernel\Exception\HttpException;
$server = new Server();
$collector = new class extends CollectorClient {
    public int $calls = 0;
    public function metrics(Server $server): array {
        $this->calls++;
        return ["status" => "ok"];
    }
};
$controller = new MetricsController();
$passed = 0; $failed = 0;
function check(string $name, bool $condition): void {
    global $passed, $failed;
    echo ($condition ? "PASS" : "FAIL") . " " . $name . PHP_EOL;
    if ($condition) { $passed++; } else { $failed++; }
}
function requestFor(bool $allowed, Server $server): Request {
    $request = Request::create("/resources", "GET");
    $request->setUserResolver(fn () => new class($allowed, $server) {
        public function __construct(private bool $allowed, private Server $server) {}
        public function can($ability, $arguments = []): bool {
            return $this->allowed && $ability === "ext.server-swap-monitor.view" && $arguments === $this->server;
        }
    });
    return $request;
}
try {
    $controller(requestFor(false, $server), $server, $collector);
    check("Unauthorized request rejected", false);
} catch (HttpException $e) {
    check("Unauthorized request rejected with HTTP 403", $e->getStatusCode() === 403);
}
check("Unauthorized request never contacts collector", $collector->calls === 0);
$response = $controller(requestFor(true, $server), $server, $collector);
check("Authorized request returns HTTP 200", $response->getStatusCode() === 200);
check("Authorized request contacts collector once", $collector->calls === 1);
check("Authorized response contains metrics", $response->getData(true) === ["status" => "ok"]);
check("Response prevents browser caching", str_contains((string) $response->headers->get("Cache-Control"), "no-store"));
echo PHP_EOL . "$passed passed, $failed failed" . PHP_EOL;
exit($failed > 0 ? 1 : 0);
