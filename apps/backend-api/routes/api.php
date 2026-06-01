<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SaveController;

/*
|--------------------------------------------------------------------------
| API Routes — Eleven Simulation
|--------------------------------------------------------------------------
|
| All routes are prefixed with /api automatically.
| Auth routes: T-115
| Save routes: T-116, T-117
|
*/

// Health check
Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'service' => 'eleven-simulation-api',
        'version' => '0.1.0',
    ]);
});

// Authenticated routes (Sanctum)
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // Saves
    Route::apiResource('saves', SaveController::class)->only([
        'index', 'store', 'show', 'update', 'destroy'
    ]);

    // Logout
    Route::post('/auth/logout', [AuthController::class, 'logout']);
});

// Auth routes
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);
