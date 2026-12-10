import { HttpError } from './errors.js';

// id з шляху чи адреси: лише додатне ціле (до 9 цифр, щоб поміститися в INTEGER)
export function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,8}$/.test(value)) {
    throw new HttpError(400, 'INVALID_ID', 'id має бути додатним цілим числом');
  }
  return Number(value);
}

// Назва: обов'язковий рядок, 1-100 символів без пробілів по краях
export function checkName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 100) {
    throw new HttpError(400, 'INVALID_NAME', 'Назва обов\'язкова і має містити від 1 до 100 символів');
  }
  return name;
}

// Опис: рядок до 2000 символів (необов'язковий - тоді порожній)
export function checkDescription(value = '') {
  if (typeof value !== 'string' || value.length > 2000) {
    throw new HttpError(400, 'INVALID_DESCRIPTION', 'Опис має бути рядком до 2000 символів');
  }
  return value;
}
