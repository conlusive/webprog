import { fileURLToPath } from 'node:url';
import express from 'express';
import db from './db.js';
import { HttpError, methodNotAllowed } from './errors.js';
import { toItem } from './item.js';
import { foundPage, registeredPage } from './pages.js';
import { removePhoto, savePhoto, uploadPhoto } from './photos.js';
import { checkDescription, checkName, parseId } from './validation.js';

const router = express.Router();
const formsDir = fileURLToPath(new URL('../forms/', import.meta.url));

// Форма реєстрації - окремий HTML-файл
router.route('/register')
  .get((req, res) => {
    res.sendFile('RegisterForm.html', { root: formsDir });
  })
  // Обробник форми. Дані прийшли як multipart/form-data (форма з файлом) або
  // application/x-www-form-urlencoded (без файлу) - у обох випадках поля лежать в req.body
  .post(uploadPhoto, async (req, res) => {
    const body = req.body ?? {};
    const name = checkName(body.inventory_name);
    const description = checkDescription(body.description);

    // Файл перевіряємо і записуємо до вставки в базу; якщо вставка не вдасться - файл видаляємо
    const dir = req.app.locals.photosDir;
    const photoFile = req.file ? await savePhoto(dir, req.file) : null;
    let row;
    try {
      row = await db.one(
        'INSERT INTO items (name, description, photo_file) VALUES ($1, $2, $3) RETURNING *',
        [name, description, photoFile]
      );
    } catch (err) {
      await removePhoto(dir, photoFile);
      throw err;
    }

    res.status(201).location(`/api/items/${row.id}`).send(registeredPage(toItem(row, req)));
  })
  .all(methodNotAllowed(['GET', 'HEAD', 'POST']));

// Форма пошуку. Без параметра id віддаємо саму форму, з id - результат пошуку.
// Форма надсилає GET: пошук нічого не змінює, а адресу з параметрами можна зберегти в закладках.
// Вимкнений прапорець браузер не надсилає взагалі, увімкнений - як includePhoto=on
router.route('/search')
  .get(async (req, res) => {
    if (req.query.id === undefined) {
      res.sendFile('SearchForm.html', { root: formsDir });
      return;
    }

    const id = parseId(req.query.id); // 400, якщо не ціле число (або параметр повторено)
    const row = await db.oneOrNone('SELECT * FROM items WHERE id = $1', [id]);
    if (!row) {
      throw new HttpError(404, 'NOT_FOUND', 'Річ не знайдено');
    }
    res.send(foundPage(toItem(row, req), req.query.includePhoto !== undefined));
  })
  .all(methodNotAllowed(['GET', 'HEAD']));

export default router;
