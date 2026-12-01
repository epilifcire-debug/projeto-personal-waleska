FROM node:22-slim AS build
WORKDIR /srv/build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-slim
# Na Shard Cloud /app é um volume vazio que esconde a imagem: usar outra pasta
WORKDIR /srv/app
ENV NODE_ENV=production
# A Shard Cloud entrega o tráfego web na porta 80 (0.0.0.0)
ENV PORT=80
COPY --from=build /srv/build/dist ./dist
COPY server.js package.json ./
EXPOSE 80
CMD ["node", "server.js"]
