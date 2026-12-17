<?php

declare(strict_types=1);

namespace ServerSwapMonitor\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Pterodactyl\Models\Server;
use ServerSwapMonitor\Services\CollectorClient;

class MetricsController
{
    public function __invoke(Request $request, Server $server, CollectorClient $collector): JsonResponse
    {
        abort_unless($request->user()->can("ext.server-swap-monitor.view", $server), 403);

        return response()->json($collector->metrics($server))->header("Cache-Control", "no-store");
    }
}
