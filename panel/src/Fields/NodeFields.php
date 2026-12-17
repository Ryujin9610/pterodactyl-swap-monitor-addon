<?php

declare(strict_types=1);

namespace ServerSwapMonitor\Fields;

use Pterodactyl\Extensions\Fields;

class NodeFields extends Fields
{
    public function rules(): array
    {
        return [
            "enabled" => ["sometimes", "boolean"],
            "collector_ip" => ["nullable", "ipv4", "required_if:enabled,true"],
            "collector_port" => ["nullable", "integer", "in:8787"],
            "collector_token" => ["nullable", "string", "max:256"],
        ];
    }

    public function secrets(): array
    {
        return ["collector_token"];
    }
}
