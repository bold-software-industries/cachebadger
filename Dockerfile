FROM node:22-alpine AS builder

WORKDIR /app

# Build toolchain needed for native modules (better-sqlite3). Stays in the
# builder stage; final image does not carry it.
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ src/
RUN npx tsc
# Drop dev deps from node_modules so we can copy the pre-compiled tree into
# the final stage without recompiling.
RUN npm prune --omit=dev

FROM node:22-alpine AS admin-builder
WORKDIR /app/admin
COPY admin/package.json admin/package-lock.json ./
RUN npm ci
COPY admin/ .
RUN npm run build

FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY --from=builder /app/node_modules node_modules/
COPY --from=builder /app/dist dist/
COPY --from=admin-builder /app/admin/dist admin/dist/

RUN mkdir -p /data/blobs

EXPOSE 5050
ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
