FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package.json ./
RUN npm install
COPY tsconfig.json ./
COPY src/ src/
RUN npx tsc

# Admin UI build (placeholder — Task 19 fills this in)
# FROM node:22-alpine AS admin-builder
# WORKDIR /app/admin
# COPY admin/package.json ./
# RUN npm install
# COPY admin/ .
# RUN npm run build

FROM node:22-alpine

RUN apk add --no-cache python3 make g++

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist dist/
# COPY --from=admin-builder /app/admin/dist admin/dist/

RUN mkdir -p /data/blobs

EXPOSE 3000
ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
