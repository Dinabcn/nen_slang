FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY data/catalog.json ./data/catalog.json
COPY scripts/build-static.mjs scripts/serve-static.mjs ./scripts/
RUN node scripts/build-static.mjs
USER node
ENV HOST=0.0.0.0 PORT=4317
EXPOSE 4317
CMD ["node", "scripts/serve-static.mjs"]
