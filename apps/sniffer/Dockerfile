FROM oven/bun:1.1.6-alpine

RUN apk add --no-cache tcpdump coreutils

WORKDIR /app

COPY server.js ./server.js

ENV PORT=8081
EXPOSE 8081

CMD ["bun", "run", "server.js"]
