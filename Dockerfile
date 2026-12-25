FROM node:22-slim

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate

WORKDIR /app
COPY . .

RUN pnpm install --no-frozen-lockfile && pnpm --filter @sabha/web build

ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["pnpm", "--filter", "@sabha/api", "start"]
