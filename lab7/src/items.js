import express from 'express';
import db from './db.js';
import { HttpError, methodNotAllowed } from './errors.js';
import { toItem } from './item.js';
import { removePhoto, savePhoto, uploadPhoto } from './photos.js';
import { checkDescription, checkName, parseId } from './validation.js';

const router = express.Router();

// Шукає річ за id; якщо її немає - 404
async function findItem(id) {
  const row = await db.oneOrNone('SELECT * FROM items WHERE id = $1', [id]);
  if (!row) {
    throw new HttpError(404, 'NOT_FOUND', 'Річ не знайдено');
  }
  return row;
}

// ---------- Колекція: /api/items ----------

// GET /api/items - перелік усіх речей, найновіші першими
router.route('/')
  .get(async (req, res) => {
    const rows = await db.any('SELECT * FROM items ORDER BY created_at DESC, id DESC');
    res.json(rows.map((row) => toItem(row, req)));
  })
  .all(methodNotAllowed(['GET', 'HEAD']));

// ---------- Елемент: /api/items/:id ----------

router.route('/:id')
  // GET - одна річ
  .get(async (req, res) => {
    const row = await findItem(parseId(req.params.id));
    res.json(toItem(row, req));
  })
  // PATCH - змінити лише передані поля (name та/або description) у JSON.
  // Інші поля тіла (id, photoUrl, createdAt) ігноруються: їх формує тільки сервер
  .patch(async (req, res) => {
    const id = parseId(req.params.id);
    const body = req.body; // undefined, якщо Content-Type не application/json
    const isObject = typeof body === 'object' && body !== null && !Array.isArray(body);
    if (!isObject || (body.name === undefined && body.description === undefined)) {
      throw new HttpError(400, 'INVALID_BODY',
        'Тіло запиту має бути JSON-об\'єктом (Content-Type: application/json) хоча б з одним полем: name, description');
    }
    // null означає "не змінювати": COALESCE залишає старе значення
    const name = body.name === undefined ? null : checkName(body.name);
    const description = body.description === undefined ? null : checkDescription(body.description);

    const row = await db.oneOrNone(
      'UPDATE items SET name = COALESCE($1, name), description = COALESCE($2, description) WHERE id = $3 RETURNING *',
      [name, description, id]
    );
    if (!row) {
      throw new HttpError(404, 'NOT_FOUND', 'Річ не знайдено');
    }
    res.json(toItem(row, req));
  })
  // DELETE - видалити річ разом із файлом фото. Один запит і видаляє рядок, і повертає ім'я файлу
  .delete(async (req, res) => {
    const row = await db.oneOrNone('DELETE FROM items WHERE id = $1 RETURNING photo_file', [parseId(req.params.id)]);
    if (!row) {
      throw new HttpError(404, 'NOT_FOUND', 'Річ не знайдено');
    }
    await removePhoto(req.app.locals.photosDir, row.photo_file);
    res.status(204).end();
  })
  .all(methodNotAllowed(['GET', 'HEAD', 'PATCH', 'DELETE']));

// ---------- Підресурс: /api/items/:id/photo ----------

router.route('/:id/photo')
  // GET - сам файл фото. res.sendFile виставляє Content-Type за розширенням (image/jpeg тощо)
  // і не додає Content-Disposition: attachment, тому браузер показує файл як зображення
  .get(async (req, res, next) => {
    const row = await findItem(parseId(req.params.id));
    if (!row.photo_file) {
      throw new HttpError(404, 'PHOTO_NOT_FOUND', 'Фото ще не завантажене');
    }
    res.set('X-Content-Type-Options', 'nosniff'); // браузер не повинен вгадувати тип сам
    res.sendFile(row.photo_file, { root: req.app.locals.photosDir }, (err) => {
      if (err) {
        next(err.code === 'ENOENT' ? new HttpError(404, 'PHOTO_NOT_FOUND', 'Файл фото не знайдено') : err);
      }
    });
  })
  // PUT - замінити фото повністю. Ідемпотентно: той самий файл двічі дає той самий стан
  .put(uploadPhoto, async (req, res) => {
    const old = await findItem(parseId(req.params.id));
    if (!req.file) {
      throw new HttpError(400, 'PHOTO_REQUIRED', 'Потрібно передати файл у полі photo (multipart/form-data)');
    }
    const dir = req.app.locals.photosDir;
    const newFile = await savePhoto(dir, req.file); // 415, якщо не зображення

    let row;
    try {
      row = await db.oneOrNone('UPDATE items SET photo_file = $1 WHERE id = $2 RETURNING *', [newFile, old.id]);
    } catch (err) {
      await removePhoto(dir, newFile);
      throw err;
    }
    if (!row) {
      // річ видалили, поки завантажувався файл
      await removePhoto(dir, newFile);
      throw new HttpError(404, 'NOT_FOUND', 'Річ не знайдено');
    }
    await removePhoto(dir, old.photo_file); // старий файл більше не потрібен
    res.json(toItem(row, req));
  })
  .all(methodNotAllowed(['GET', 'HEAD', 'PUT']));

export default router;
