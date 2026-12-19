import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { toSqliteSql } from '../services/sqlPlaceholders.js'

describe('SQLite SQL placeholder conversion', () => {
  it('preserves repeated PostgreSQL parameter indexes', () => {
    const sql = toSqliteSql('SELECT $1 AS first, $2 AS second, $1 AS repeated')
    expect(sql).toBe('SELECT ?1 AS first, ?2 AS second, ?1 AS repeated')

    const database = new DatabaseSync(':memory:')
    try {
      expect(database.prepare(sql).get('same', 'other')).toEqual({ first: 'same', second: 'other', repeated: 'same' })
    } finally {
      database.close()
    }
  })
})
