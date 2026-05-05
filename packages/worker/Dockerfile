FROM node:20-alpine AS base
RUN npm install -g pnpm@9

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .npmrc* ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/worker/package.json ./packages/worker/
RUN pnpm install --frozen-lockfile --filter @satellite-registry/worker...

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared/ ./packages/shared/
COPY packages/worker/ ./packages/worker/
RUN pnpm --filter @satellite-registry/shared build
RUN pnpm --filter @satellite-registry/worker build

FROM node:20-alpine AS runtime
RUN npm install -g pnpm@9
WORKDIR /app
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/worker/dist ./packages/worker/dist
COPY --from=build /app/packages/worker/package.json ./packages/worker/
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .npmrc* ./
# Redirect shared exports to compiled dist (src/index.ts is not available at runtime)
RUN node -e "const fs=require('fs'),p='packages/shared/package.json',j=JSON.parse(fs.readFileSync(p,'utf8'));j.exports['.'].import='./dist/index.js';j.exports['.'].default='./dist/index.js';fs.writeFileSync(p,JSON.stringify(j))"
RUN pnpm install --frozen-lockfile --prod --filter @satellite-registry/worker...

CMD ["node", "packages/worker/dist/index.js"]
