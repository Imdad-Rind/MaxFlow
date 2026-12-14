FROM node:22-alpine
RUN apk add --no-cache openssl

EXPOSE 3000

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json* ./

RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# The public app URL is baked into the build: React Router only accepts form posts from it (react-router.config.ts).
ARG SHOPIFY_APP_URL
RUN test -n "$SHOPIFY_APP_URL" || (echo "Build with --build-arg SHOPIFY_APP_URL=https://your-app-url" && exit 1)
RUN npm run build

CMD ["npm", "run", "docker-start"]
