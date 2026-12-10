# Лабораторна робота №7 - сервіс інвентаризації

Express 5 + PostgreSQL (pg-promise), усе працює в Docker. Сервіс веде облік речей: назва, опис, фото.
Дані речей зберігаються в PostgreSQL, фото - файлами в окремому томі Docker.

## Запуск

    cp .env.sample .env        # і задайте власний POSTGRES_PASSWORD
    docker compose up --build

Після запуску (порт за замовчуванням 8080):

- форма реєстрації - http://localhost:8080/register
- форма пошуку - http://localhost:8080/search
- документація Swagger UI - http://localhost:8080/docs
- перелік речей (JSON) - http://localhost:8080/api/items

Зупинка: `docker compose down` (речі й фото зберігаються), `docker compose down --volumes` (усе видаляється).

## Аргументи командного рядка сервера

Усі три обов'язкові; без них програма виводить помилку. У Docker їх задає `compose.yaml` зі змінних `.env`.

    node src/server.js --address 0.0.0.0 --port 3000 --photos-dir ./photos

## Структура проєкту

    db/init.sql        створення таблиці items
    forms/             HTML-форми реєстрації та пошуку
    src/server.js      аргументи командного рядка (commander), запуск
    src/app.js         збирання застосунку, Swagger UI на /docs
    src/web.js         маршрути форм: /register, /search
    src/items.js       JSON API: /api/items, /api/items/{id}, /api/items/{id}/photo
    src/photos.js      розбір multipart (multer), перевірка типу та збереження файлів
    src/validation.js  перевірка id, назви, опису
    src/errors.js      HttpError, 404, 405, єдина обробка помилок
    src/pages.js       HTML-сторінки результатів
    openapi.yaml       специфікація для Swagger UI
    collection.json    колекція Postman
    test-data/         файли для тестів (зображення, текстовий файл, завеликий файл)

## Розробка в контейнері

- Сервер запускає `nodemon`: зміна файлу в `src/`, `forms/` чи `openapi.yaml` перезапускає сервер без перезбирання образу.
- Сервер працює з `--inspect=0.0.0.0:9229`: у Chrome відкрийте `chrome://inspect`, додайте `localhost:9229`
  і натисніть inspect.
- Колекція Postman - `collection.json`. Імпортуйте її в Postman і в налаштуваннях встановіть Working directory
  на папку проєкту (щоб працювали шляхи до файлів із `test-data/`). Змінна `baseUrl` задана в колекції.
  Папки 1-4 запускаються підряд. Папка 5 (код 500) виконується вручну: `docker compose stop db`, запит,
  потім `docker compose start db`.

## API

Ресурс **річ** (`/api/items`) і його підресурс **фото** (`/api/items/{id}/photo`); окремо - дві веб-форми.
Ідентифікатор `id` - ціле число, яке формує база (1, 2, 3, ...), клієнт його не передає.

### Операції

| Дія | Метод і шлях | Content-Type запиту | Вхідні дані | Успішна відповідь | Помилки |
|---|---|---|---|---|---|
| Форма реєстрації | GET /register | - | - | 200, text/html | 500 |
| Зареєструвати річ | POST /register | multipart/form-data (або application/x-www-form-urlencoded, якщо без фото) | `inventory_name` (текст, обов'язково, 1-100), `description` (текст, до 2000), `photo` (файл, до 5 МБ: jpeg, png, gif, webp) | 201, text/html, заголовок `Location: /api/items/{id}` | 400, 413, 415, 500 |
| Форма пошуку | GET /search (без параметра `id`) | - | - | 200, text/html | 500 |
| Знайти річ за id | GET /search?id=5&includePhoto=on | - (параметри в адресі) | `id` (ціле, обов'язково), `includePhoto` (прапорець: якщо є - додається посилання на фото) | 200, text/html | 400, 404, 500 |
| Перелік усіх речей | GET /api/items | - | - | 200, application/json, масив Item | 500 |
| Одна річ | GET /api/items/{id} | - | шлях: `id` | 200, application/json, Item | 400, 404, 500 |
| Змінити назву та/або опис | PATCH /api/items/{id} | application/json | `name` (рядок 1-100), `description` (рядок до 2000); потрібне хоча б одне поле | 200, application/json, Item | 400, 404, 500 |
| Отримати фото | GET /api/items/{id}/photo | - | шлях: `id` | 200, image/jpeg, image/png, image/gif або image/webp | 400, 404, 500 |
| Замінити фото | PUT /api/items/{id}/photo | multipart/form-data | `photo` (файл, обов'язково, до 5 МБ) | 200, application/json, Item | 400, 404, 413, 415, 500 |
| Видалити річ | DELETE /api/items/{id} | - | шлях: `id` | 204, без тіла | 400, 404, 500 |

Для кожного існуючого шляху з непідтримуваним методом сервер повертає **405** із заголовком `Allow`,
для неіснуючого шляху - **404**. Метод OPTIONS на існуючому шляху повертає 204 із заголовком `Allow`.

### Item (відповідь)

| Поле | Тип | Хто задає | Пояснення |
|---|---|---|---|
| id | integer | сервер | унікальний ідентифікатор |
| name | string | клієнт | назва, 1-100 символів (обов'язкова) |
| description | string | клієнт | опис, до 2000 символів (може бути порожнім) |
| photoUrl | string або null | сервер | посилання на фото; `null`, якщо фото ще не завантажене |
| createdAt | string (date-time) | сервер | дата реєстрації |

Поля `id`, `photoUrl`, `createdAt` формує лише сервер; якщо клієнт передасть їх у PATCH, вони ігноруються.

### Коди стану і помилки

| Код | Коли | `error` |
|---|---|---|
| 201 | річ зареєстровано (заголовок Location) | - |
| 200 | успішне читання, зміна чи заміна фото | - |
| 204 | річ видалено | - |
| 400 | id не є цілим числом; немає назви або вона задовга; опис задовгий; PATCH без JSON або без полів; у PUT немає файлу | INVALID_ID, INVALID_NAME, INVALID_DESCRIPTION, INVALID_BODY, PHOTO_REQUIRED |
| 404 | речі немає; фото ще не завантажене; невідомий шлях | NOT_FOUND, PHOTO_NOT_FOUND |
| 405 | існуючий шлях, але інший метод (заголовок `Allow`) | METHOD_NOT_ALLOWED |
| 413 | файл більший за 5 МБ | PAYLOAD_TOO_LARGE |
| 415 | файл не є зображенням (jpeg, png, gif, webp) | UNSUPPORTED_MEDIA_TYPE |
| 500 | несподівана помилка сервера (наприклад, база недоступна) | INTERNAL_ERROR |

Помилки API (`/api/...`) мають однаковий JSON: `{ "error": "<КОД>", "message": "<текст>" }`.
Для веб-форм (`/register`, `/search`) ті самі код і текст показуються на HTML-сторінці.
