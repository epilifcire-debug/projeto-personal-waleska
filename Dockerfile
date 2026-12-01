FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
# A Shard Cloud entrega o tráfego web na porta 80 (0.0.0.0)
ENV PORT=80
COPY --from=build /app/dist ./dist
COPY server.js package.json ./
EXPOSE 80
CMD ["node", "server.js"]
