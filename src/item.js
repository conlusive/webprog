// Рядок з бази -> об'єкт речі з відповіді API (схема Item)
export function toItem(row, req) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    // Фото - окремий підресурс: у JSON лише посилання на нього, а не саме зображення
    photoUrl: row.photo_file ? `${req.protocol}://${req.get('host')}/api/items/${row.id}/photo` : null,
    createdAt: row.created_at,
  };
}
