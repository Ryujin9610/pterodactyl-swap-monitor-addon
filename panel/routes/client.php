<?php

use Illuminate\Support\Facades\Route;
use ServerSwapMonitor\Http\Controllers\StatusController;

// Final URL: GET /api/client/extensions/server-swap-monitor/status
Route::get('/status', StatusController::class)->name('status');
