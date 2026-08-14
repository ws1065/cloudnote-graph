FROM node:22-alpine

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY skills ./skills
COPY data ./data

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "src/server.js"]
