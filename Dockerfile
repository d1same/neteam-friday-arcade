FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY build.mjs ./
COPY public ./public
COPY shared ./shared
COPY server ./server
COPY test ./test
# Browser-independent steering reference used in the simulation tests only.
COPY client/steering.js ./client/steering.js
RUN npm run build && npm test && npm prune --offline --omit=dev --no-audit --no-fund

# Test the exact files admitted by .dockerignore, before publishing either platform.
ARG REQUIRE_WEB=0
RUN --mount=type=bind,source=downloads,target=/app/downloads if [ "$REQUIRE_WEB" = 1 ]; then node test/browser-package.mjs; fi

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=4802
RUN mkdir -p /data && chown node:node /data
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY downloads ./downloads
USER node
EXPOSE 4802
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:4802/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/index.mjs"]
