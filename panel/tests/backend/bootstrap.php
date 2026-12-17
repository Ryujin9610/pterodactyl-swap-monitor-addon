<?php

declare(strict_types=1);

$panelRoot = dirname(__DIR__, 3) . "/.panel";
$autoload = $panelRoot . "/vendor/autoload.php";

if (!is_file($autoload)) {
    throw new RuntimeException("Isolated Panel dependencies are missing. Install the pinned upstream dependencies first.");
}

require_once $autoload;

$app = new \Illuminate\Foundation\Application($panelRoot);
\Illuminate\Container\Container::setInstance($app);
\Illuminate\Support\Facades\Facade::clearResolvedInstances();
\Illuminate\Support\Facades\Facade::setFacadeApplication($app);

$app->instance(\Illuminate\Http\Client\Factory::class, new \Illuminate\Http\Client\Factory());
\Illuminate\Support\Facades\Http::preventStrayRequests();

if (\Illuminate\Database\Eloquent\Model::getConnectionResolver() !== null) {
    throw new RuntimeException("Unexpected database connection resolver.");
}

$factory = (new ReflectionClass(\Illuminate\Routing\ResponseFactory::class))->newInstanceWithoutConstructor();
$app->instance(\Illuminate\Contracts\Routing\ResponseFactory::class, $factory);

return $app;
