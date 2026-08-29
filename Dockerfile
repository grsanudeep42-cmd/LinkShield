FROM node:20-slim

# Install Chromium + all dependencies it needs (Puppeteer uses system Chromium)
RUN apt-get update && apt-get install -y \
    chromium \
    fonts-liberation \
    ca-certificates \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Tell Puppeteer to skip its own Chromium download and use the system one
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV NODE_ENV=production

WORKDIR /app

# Install all deps (including dev deps — tsx is a devDep but needed to run TS)
COPY package*.json ./
RUN npm ci

# Copy server source and TypeScript config
COPY server/ ./server/
COPY tsconfig.json ./

EXPOSE 3001

CMD ["npm", "run", "proxy"]
