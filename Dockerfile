# Railway (and any other container/PaaS host) build.
#
# Deliberately NOT @sparticuz/chromium — that package exists to work around
# AWS Lambda's constraints (read-only filesystem outside /tmp, hard bundle-size
# caps). Railway runs a normal persistent container with full apt access, so
# it gets a real Chromium install instead, through the exact same CHROME_PATH
# mechanism already used for a bare-VPS deploy (see lib/audit/chrome.ts) —
# no code branching on NODE_ENV, no serverless-specific binary.
FROM node:20-bookworm-slim

# Chromium plus the shared libraries it needs to actually launch headless on a
# minimal Debian image — chrome-launcher/Lighthouse fail on missing shared
# libs, not just a missing binary, and a slim base doesn't carry these by default.
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      fonts-liberation \
      fonts-noto-color-emoji \
      libnss3 \
      libatk-bridge2.0-0 \
      libgtk-3-0 \
      libxss1 \
      libasound2 \
    && rm -rf /var/lib/apt/lists/*

# Read by lib/env.ts -> lib/audit/chrome.ts to pick the Chrome binary.
ENV CHROME_PATH=/usr/bin/chromium

WORKDIR /app

# Pins the exact pnpm version from package.json's "packageManager" field so
# the lockfile resolves identically to local dev — not whatever pnpm happens
# to be latest.
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN corepack pnpm install --frozen-lockfile

COPY . .
RUN corepack pnpm build

# Railway injects PORT at runtime; `next start` reads it natively.
CMD ["corepack", "pnpm", "start"]
