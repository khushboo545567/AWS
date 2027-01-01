# 1. Start from a small official Node image
FROM node:20-alpine

# 2. Folder inside the container where the app will live
WORKDIR /app

# 3. Copy only package files first (so Docker can cache npm install)
COPY package*.json ./

# 4. Install only production dependencies
RUN npm install --omit=dev

# 5. Copy the rest of your backend code
COPY . .

# 6. Document the port the app listens on
EXPOSE 5000

# 7. Command that runs when the container starts
CMD ["npm", "start"]
