# Static site (PRD K5): build in a throwaway stage, ship only dist/ on nginx alpine.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginx:1-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
HEALTHCHECK --interval=120s --timeout=5s --start-period=30s --start-interval=2s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
