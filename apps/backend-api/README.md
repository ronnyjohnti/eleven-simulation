# Eleven Simulation — Backend API

Laravel 11 REST API for cloud saves and authentication.

## Requirements
- PHP 8.2+
- Composer
- PostgreSQL 15+
- Redis 7+

## Setup

```bash
cp .env.example .env
php artisan key:generate
php artisan migrate
```

## Running locally
Use Docker Compose from the monorepo root:
```bash
docker compose up -d
```

Or run directly:
```bash
php artisan serve
```
