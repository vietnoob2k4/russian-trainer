FROM node:22-bookworm-slim
WORKDIR /app

# Install Python3 and eSpeak NG for local Russian speech synthesis (scripts/synthesize.py).
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 espeak-ng libespeak-ng1 \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NODE_ENV=production
RUN npm run build && npm prune --omit=dev

EXPOSE 10000
CMD ["sh", "-c", "npx next start --hostname 0.0.0.0 --port ${PORT:-10000}"]
