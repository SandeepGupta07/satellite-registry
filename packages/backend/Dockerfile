FROM node:20-alpine AS base
RUN npm install -g pnpm@9

# Install deps
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .npmrc* ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/backend/package.json ./packages/backend/
RUN pnpm install --frozen-lockfile --filter @satellite-registry/backend...

# Build
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared/ ./packages/shared/
COPY packages/backend/ ./packages/backend/
RUN pnpm --filter @satellite-registry/shared build
RUN pnpm --filter @satellite-registry/backend build

# Runtime
FROM node:20-alpine AS runtime
RUN npm install -g pnpm@9
WORKDIR /app
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/backend/dist ./packages/backend/dist
COPY --from=build /app/packages/backend/src/database/schema.sql ./packages/backend/dist/database/schema.sql
COPY --from=build /app/packages/backend/package.json ./packages/backend/
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .npmrc* ./
# Redirect shared exports to compiled dist (src/index.ts is not available at runtime)
RUN node -e "const fs=require('fs'),p='packages/shared/package.json',j=JSON.parse(fs.readFileSync(p,'utf8'));j.exports['.'].import='./dist/index.js';j.exports['.'].default='./dist/index.js';fs.writeFileSync(p,JSON.stringify(j))"
RUN pnpm install --frozen-lockfile --prod --filter @satellite-registry/backend...

EXPOSE 3001
CMD ["node", "packages/backend/dist/index.js"]
