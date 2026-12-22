FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY index.html ./
COPY src ./src
COPY public ./public
RUN npm run build:local

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build /build/dist ./dist
COPY package.json server.js ./
COPY src/model.js src/categories.js src/locale.js src/en.json ./src/
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
