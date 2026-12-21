FROM node:24-bookworm-slim
ENV NODE_ENV=production PUPPETEER_SKIP_DOWNLOAD=true PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium WA_CONTAINER=1 HOST=0.0.0.0 PORT=3211 WA_DATA_DIR=/data HOME=/home/node
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-noto-core fonts-noto-color-emoji tini gosu && rm -rf /var/lib/apt/lists/* && install -d -m 700 -o node -g node /data
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --omit=optional --no-audit --no-fund
COPY *.js ./
EXPOSE 3211
ENTRYPOINT ["tini","--"]
CMD ["sh","-c","chown node:node /data && chmod 700 /data && exec gosu node node server.js"]
