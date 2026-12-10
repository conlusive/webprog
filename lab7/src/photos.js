import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { HttpError } from './errors.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 МБ

// multer розбирає multipart/form-data. Файл залишається в пам'яті (memoryStorage):
// на диск його записуємо самі лише після перевірки типу, тому сміття на диску не залишається
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 10, fieldSize: 20 * 1024 },
}).single('photo');

// Middleware: розбирає поле photo і перетворює помилки multer на наші HttpError
export function uploadPhoto(req, res, next) {
  parser(req, res, (err) => {
    if (!err) {
      next();
    } else if (err.code === 'LIMIT_FILE_SIZE') {
      next(new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Файл завеликий (максимум 5 МБ)'));
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      next(new HttpError(400, 'PHOTO_REQUIRED', 'Файл потрібно передати в полі photo'));
    } else {
      next(new HttpError(400, 'INVALID_BODY', 'Некоректне multipart/form-data'));
    }
  });
}

// Тип файлу визначаємо за його початковими байтами, а не за Content-Type чи іменем,
// які надсилає клієнт і які можна підробити. Повертає розширення або null
export function detectImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 6 && ['GIF87a', 'GIF89a'].includes(buf.toString('latin1', 0, 6))) return 'gif';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Перевіряє файл і записує його в директорію під випадковим ім'ям; повертає ім'я файлу.
// Ім'я клієнта не використовується взагалі (захист від ../ та перезапису чужих файлів)
export async function savePhoto(dir, file) {
  const ext = detectImageType(file.buffer);
  if (!ext) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Файл має бути зображенням jpeg, png, gif або webp');
  }
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.promises.writeFile(path.join(dir, name), file.buffer);
  return name;
}

// Видаляє файл фото; відсутній файл - не помилка
export async function removePhoto(dir, name) {
  if (!name) return;
  try {
    await fs.promises.unlink(path.join(dir, name));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Не вдалося видалити фото:', err.message);
  }
}
