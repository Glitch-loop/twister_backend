# -------- Build Stage --------
FROM node:22-slim AS builder
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm ci
COPY nest-cli.json ./
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build
# -------- Production Stage --------
FROM node:22-slim
WORKDIR /usr/src/app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /usr/src/app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
