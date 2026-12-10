import fs from 'node:fs';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { errorHandler, notFound } from './errors.js';
import itemsRouter from './items.js';
import webRouter from './web.js';

// Специфікація читається з openapi.yaml під час запуску: у коді її копії немає
const spec = YAML.parse(fs.readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8'));

// Застосунок створюється функцією: директорію для фото сервер отримує з аргументів командного рядка
export default function createApp({ photosDir }) {
  const app = express();
  app.locals.photosDir = photosDir;

  // Розбір тіла запиту: JSON (PATCH) і форми без файлів (urlencoded).
  // multipart/form-data (форми з файлом) розбирає multer прямо в маршрутах
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec)); // Swagger UI

  app.use(webRouter); // веб-форми: /register, /search

  app.use('/api/items', itemsRouter); // JSON API

  app.use(notFound); // жоден маршрут не підійшов
  app.use(errorHandler); // завжди останнім

  return app;
}
