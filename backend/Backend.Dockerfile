FROM node:18-alpine

WORKDIR /app

# Install dependencies first for better layer caching
COPY package*.json ./
RUN npm install

# Copy the rest of the backend source
COPY . .

# Ensure the uploads directory exists and is readable/writable inside Docker
RUN mkdir -p /app/uploads && chmod 755 /app/uploads

EXPOSE 5000

CMD ["node", "server.js"]
