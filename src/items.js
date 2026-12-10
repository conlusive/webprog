import express from 'express';
import db from './db.js';
import { HttpError, methodNotAllowed } from './errors.js';
import { toItem } from './item.js';
import { parseId } from './validation.js';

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
  .all(methodNotAllowed(['GET', 'HEAD']));

export default router;
