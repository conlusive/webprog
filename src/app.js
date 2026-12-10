import express from 'express';

// Застосунок створюється функцією: директорію для фото сервер отримує з аргументів командного рядка
export default function createApp({ photosDir }) {
  const app = express();
  app.locals.photosDir = photosDir;
  return app;
}
