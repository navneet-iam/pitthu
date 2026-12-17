FROM node:22-bookworm-slim
WORKDIR /game
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# Only the authoritative simulation and networking packages run on Railway.
RUN node -e "const fs=require('node:fs'),p=require('./package.json');for(const name in p.dependencies)if(!['@dimforge/rapier3d-compat','express','socket.io'].includes(name))delete p.dependencies[name];fs.writeFileSync('package.json',JSON.stringify(p))" \
    && npm ci --omit=dev --no-audit --no-fund \
    && npm cache clean --force
COPY server/ server/
COPY shared/ shared/
USER node
CMD ["node","server/index.js","--backend"]
