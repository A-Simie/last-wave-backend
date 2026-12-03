FROM node:22.23.4-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@12.21.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
COPY test ./test
RUN pnpm build
FROM node:22.23.4-bookworm-slim
WORKDIR /app
RUN npm install --global pnpm@12.21.0
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY --from=build /app/dist ./dist
COPY certs/supabase-prod-ca-2021.crt ./certs/supabase-prod-ca-2021.crt
COPY --chmod=755 scripts/start-render.sh /app/scripts/start-render.sh
USER node
EXPOSE 3001
CMD ["node","dist/src/main.js"]
