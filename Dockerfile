FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NODE_ENV=production
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
# Install Python3 and eSpeak NG for local Russian speech synthesis (scripts/synthesize.py).
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 espeak-ng libespeak-ng1 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=10000

COPY --from=build --chown=node:node /app/package.json /app/server.mjs /app/next.config.mjs ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/scripts ./scripts

USER node
EXPOSE 10000
CMD ["node", "server.mjs"]
