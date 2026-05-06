# OnlyChat.com — single-image build (client + server on one origin)
FROM node:20-alpine AS build
WORKDIR /app

# Install client + server deps with caching layers
COPY server/package.json server/
COPY client/package.json client/
RUN npm --prefix server install --omit=dev && npm --prefix client install

# Copy source and build the client
COPY server ./server
COPY client ./client
RUN npm --prefix client run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/server ./server
COPY --from=build /app/client/dist ./client/dist
COPY package.json ./

EXPOSE 3002
CMD ["node", "server/index.js"]
