import { escapeHtml, page } from './pages.js';

// Помилка з відомим кодом стану; errorHandler перетворює її на відповідь
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Для існуючого шляху з непідтримуваним методом: 405 і заголовок Allow (а не 404).
// Реєструється в маршруті останнім через route.all(): спрацьовує лише для методів, яких там немає
export function methodNotAllowed(allowed) {
  return (req, res) => {
    res.set('Allow', allowed.join(', '));
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    throw new HttpError(405, 'METHOD_NOT_ALLOWED', `Метод ${req.method} для цього шляху не підтримується. Дозволено: ${allowed.join(', ')}`);
  };
}

// Невідомий шлях
export function notFound(req, res) {
  throw new HttpError(404, 'NOT_FOUND', 'Такого шляху не існує');
}

// Єдиний формат помилки: API (/api/...) повертає JSON { error, message },
// веб-форми - HTML-сторінку з тими самими кодом і текстом.
// Express 5 сам передає сюди і помилки async-обробників (rejected promise)
export function errorHandler(err, req, res, next) {
  let status;
  let code;
  let message;

  if (err instanceof HttpError) {
    ({ status, code, message } = err);
  } else if (err.type === 'entity.too.large') {
    // express.json(): тіло завелике
    [status, code, message] = [413, 'PAYLOAD_TOO_LARGE', 'Тіло запиту завелике'];
  } else if (err.status >= 400 && err.status < 500) {
    // express.json(): некоректний JSON тощо
    [status, code, message] = [400, 'INVALID_BODY', 'Некоректне тіло запиту'];
  } else {
    console.error('Помилка:', err);
    [status, code, message] = [500, 'INTERNAL_ERROR', 'Внутрішня помилка сервера'];
  }

  if (req.originalUrl.startsWith('/api/')) {
    res.status(status).json({ error: code, message });
  } else {
    res.status(status).send(page(`Помилка ${status}`, `<h1>Помилка ${status}</h1>
<p><b>${escapeHtml(code)}</b>: ${escapeHtml(message)}</p>
<p><a href="/register">Реєстрація</a> | <a href="/search">Пошук</a></p>`));
  }
}
