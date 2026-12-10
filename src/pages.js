// Прості HTML-сторінки з результатом для веб-форм.
// Усі значення, які ввів користувач, екрануються: інакше назва <script> виконалась би в браузері (XSS)

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function page(title, body) {
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
</head>
<body>
${body}
</body>
</html>`;
}

// Опис речі у вигляді списку; включає посилання на фото, якщо воно є і його просили
function itemDetails(item, withPhoto) {
  let html = `<ul>
<li>ID: ${item.id}</li>
<li>Назва: ${escapeHtml(item.name)}</li>
<li>Опис: ${escapeHtml(item.description)}</li>
<li>Дата реєстрації: ${item.createdAt.toISOString()}</li>`;
  if (withPhoto) {
    html += item.photoUrl
      ? `\n<li>Фото: <a href="${escapeHtml(item.photoUrl)}">${escapeHtml(item.photoUrl)}</a></li>`
      : '\n<li>Фото: ще не завантажене</li>';
  }
  return `${html}\n</ul>`;
}

export function registeredPage(item) {
  return page('Річ зареєстровано', `<h1>Річ зареєстровано</h1>
${itemDetails(item, true)}
<p><a href="/api/items/${item.id}">Дані речі (JSON)</a></p>
<p><a href="/register">Зареєструвати ще</a> | <a href="/search">Пошук</a></p>`);
}

export function foundPage(item, includePhoto) {
  return page('Результат пошуку', `<h1>Річ знайдено</h1>
${itemDetails(item, includePhoto)}
<p><a href="/search">Новий пошук</a> | <a href="/register">Реєстрація</a></p>`);
}
