FROM node:22-alpine
WORKDIR /app

# Спочатку лише package*.json - щоб шар із залежностями кешувався.
# Встановлюємо і devDependencies: у контейнері сервер запускає nodemon
COPY package*.json ./
RUN npm ci

# Решту файлів проєкту (без того, що в .dockerignore)
COPY . .

EXPOSE 3000 9229

# Без аргументів сервер виведе зрозумілу помилку; справжні аргументи задає compose.yaml
CMD ["node", "src/server.js"]
