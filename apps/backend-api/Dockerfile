FROM dunglas/frankenphp:1.12-php8.5

ENV SERVER_NAME=:80

WORKDIR /app

# Install Composer
COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

COPY composer.json composer.lock ./

# Install system dependencies
RUN apt update && apt install -y unzip \
    && install-php-extensions \
        pdo \
        pdo_pgsql \
        mbstring \
        zip \
        pcntl \
        redis \
    && composer install --no-dev --optimize-autoloader --no-interaction --quiet

COPY . .

RUN chown -R www-data:www-data storage bootstrap/cache

EXPOSE 80
