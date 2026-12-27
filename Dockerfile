# The game is a static site: saves live in the player's browser
FROM node:26-slim AS build
WORKDIR /app
COPY package.json ./
# The pnpm version comes from "packageManager" in package.json
RUN npm install -g "$(node -p "require('./package.json').packageManager.split('+')[0]")"
COPY . .
RUN pnpm install --frozen-lockfile --filter "frontend..."
RUN pnpm --filter frontend build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1/ || exit 1
