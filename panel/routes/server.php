<?php

use Illuminate\Support\Facades\Route;
use ServerSwapMonitor\Http\Controllers\MetricsController;

Route::get("/resources", MetricsController::class)->name("metrics");
