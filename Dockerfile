# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app/src

COPY src/package.json src/package-lock.json ./
COPY src/shared ./shared
COPY src/backend/package.json ./backend/
COPY src/web-client/package.json ./web-client/
COPY src/mobile-client/package.json ./mobile-client/

RUN npm ci --ignore-scripts --workspace=@fithub/contracts --workspace=@fithub/api --include-workspace-root=true

COPY src/backend ./backend

RUN npx prisma generate --schema=backend/prisma/schema.prisma \
  && npm run build -w @fithub/contracts \
  && npm run build -w @fithub/api \
  && node -e "const fs=require('fs'),p='shared/package.json',j=JSON.parse(fs.readFileSync(p,'utf8'));delete j.scripts.prepare;fs.writeFileSync(p,JSON.stringify(j,null,2));" \
  && cp -a node_modules/.prisma /tmp/.prisma \
  && npm prune --omit=dev --ignore-scripts --workspace=@fithub/contracts --workspace=@fithub/api --include-workspace-root=true \
  && rm -rf node_modules/.prisma \
  && mv /tmp/.prisma node_modules/.prisma \
  && rm -rf shared/src shared/tsconfig.json backend/src backend/test backend/tsconfig.json

FROM node:22-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app/src

COPY --from=builder /app/src ./

WORKDIR /app/src/backend
EXPOSE 3000

CMD ["node", "dist/src/main.js"]
