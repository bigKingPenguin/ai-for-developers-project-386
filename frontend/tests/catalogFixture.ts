import { DatabaseSync } from 'node:sqlite'

export function seedCatalog(dbPath: string) {
  const db = new DatabaseSync(dbPath)
  try {
    const insert = db.prepare(`INSERT INTO meeting_types
      (id, title, description, duration_minutes, title_key, description_key, created_at)
      VALUES (?, 'Консультация', ?, ?, 'консультация', ?, ?)`)
    insert.run('first', 'Разбор резюме', 30, 'разбор резюме', 10)
    insert.run('second', 'Подготовка к собеседованию', 60, 'подготовка к собеседованию', 20)
  } finally {
    db.close()
  }
}
