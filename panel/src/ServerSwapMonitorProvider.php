<?php

declare(strict_types=1);

namespace ServerSwapMonitor;

use Pterodactyl\Extensions\ExtensionProvider;
use Pterodactyl\Models\Node;
use ServerSwapMonitor\Fields\NodeFields;

class ServerSwapMonitorProvider extends ExtensionProvider
{
    public function boot(): void
    {
        $this->registerApiRoutes();
        $this->registerFields(Node::class, NodeFields::class);
        $this->registerPermissions("Server Swap Monitor", [
            "view" => "Allows viewing server RAM and swap usage.",
        ]);
    }
}
