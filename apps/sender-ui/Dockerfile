FROM oven/bun:1.1.6-alpine

WORKDIR /app

COPY server.js ./server.js
COPY public ./public

ENV PORT=8080
EXPOSE 8080

CMD ["bun", "run", "server.js"]
