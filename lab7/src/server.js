import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import createApp from './app.js';
import db, { pgp } from './db.js';

// ---------- Аргументи командного рядка ----------
// requiredOption: без будь-якого з трьох параметрів commander виводить помилку і завершує програму
const program = new Command();
program
  .name('inventory-service')
  .description('Сервіс інвентаризації')
  .requiredOption('-a, --address <address>', 'адреса, на якій слухає сервер (наприклад 0.0.0.0)')
  .requiredOption('-p, --port <number>', 'порт сервера (наприклад 3000)')
  .requiredOption('-d, --photos-dir <path>', 'директорія для файлів фото');
program.parse();
const options = program.opts();

const port = Number(options.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  program.error(`error: порт має бути цілим числом від 1 до 65535, отримано "${options.port}"`);
}

// Директорію, якої ще немає, створюємо під час запуску
const photosDir = path.resolve(options.photosDir);
fs.mkdirSync(photosDir, { recursive: true });

// ---------- Запуск ----------
const app = createApp({ photosDir });

const server = app.listen(port, options.address, async () => {
  console.log(`Сервер запущено: http://${options.address}:${port}`);
  console.log(`Директорія для фото: ${photosDir}`);
  try {
    await db.one('SELECT 1');
    console.log('З\'єднання з базою даних встановлено');
  } catch (err) {
    console.error('Увага: база даних недоступна:', err.message);
  }
});

// docker stop надсилає SIGTERM: коректно закриваємо сервер і з'єднання з базою
function shutdown() {
  server.close(() => {
    pgp.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
