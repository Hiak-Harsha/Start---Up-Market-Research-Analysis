FROM node:20-alpine

WORKDIR /app
COPY market/Backend/package*.json ./
RUN npm ci --omit=dev

COPY market/Backend/ ./

EXPOSE 3001
CMD ["node", "server.js"]
