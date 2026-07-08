# syntax=docker/dockerfile:1

FROM oven/bun:1.3.14

RUN apt-get update && apt-get install -y --no-install-recommends dumb-init curl adduser && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

RUN addgroup --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nodejs

RUN mkdir -p logs && chown -R nodejs:nodejs /app/backend

USER nodejs

COPY --chown=nodejs:nodejs package.json bun.lockb* ./
COPY --chown=nodejs:nodejs prisma ./prisma
RUN bun install --frozen-lockfile

COPY --chown=nodejs:nodejs tsconfig.json ./
COPY --chown=nodejs:nodejs src ./src

RUN bun run prisma generate

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -f http://127.0.0.1:3000/api/v1/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["bun", "src/server.ts"]
