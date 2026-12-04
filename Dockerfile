# PHOENIX — production image (Railway builds this automatically when the file is at the repo root)
FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# 1) dependencies (cached between deploys while package files don't change)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 2) build
COPY . .
RUN npm run build

# 3) run: migrations + first admin run automatically, then the server starts on $PORT
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
