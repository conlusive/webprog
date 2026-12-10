import express from 'express';
import db from './db.js';
import { HttpError, methodNotAllowed } from './errors.js';
import { toItem } from './item.js';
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
  .all(methodNotAllowed(['GET', 'HEAD', 'PATCH']));

export default router;
