/** Convert PostgreSQL `$n` parameters to SQLite's numbered `?n` syntax. */
export function toSqliteSql(sql) {
  return sql.replace(/\$(\d+)/g, '?$1')
}
