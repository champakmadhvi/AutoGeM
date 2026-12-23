FROM mcr.microsoft.com/playwright:v1.58.0-noble
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.mjs ./
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm", "start"]
