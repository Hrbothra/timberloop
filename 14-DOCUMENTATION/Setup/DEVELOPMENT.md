## Database Upgrade Path (PostgreSQL)

While the application currently uses SQLite for simplicity and zero-configuration development, it's designed to migrate to PostgreSQL for production use. Here's how to upgrade:

### 1. Install PostgreSQL
- Download and install PostgreSQL from https://www.postgresql.org/download/
- Create a database: `createdb timberloop`
- Create a user with appropriate permissions

### 2. Configure Environment Variables
In your `.env` file (or production environment):
```
USE_POSTGRES=true
DB_HOST=localhost
DB_PORT=5432
DB_NAME=timberloop
DB_USER=your_postgres_user
DB_PASS=your_postgres_password
```

### 3. Schema Migration
The current schema is SQLite-optimized. For PostgreSQL, you'll need to:
- Change TEXT PRIMARY KEY to UUID or SERIAL where appropriate
- Adjust boolean fields (SQLite uses INTEGER 0/1, PostgreSQL uses BOOLEAN)
- Modify timestamp handling (PostgreSQL has better timestamp with time zone support)
- Update any SQLite-specific PRAGMAs

### 4. Connection Pooling
The database service includes built-in connection pooling for PostgreSQL:
- `DB_POOL_MAX`: Maximum connections (default: 20)
- `DB_POOL_IDLE_TIMEOUT`: Idle timeout in ms (default: 30000)
- `DB_POOL_CONNECTION_TIMEOUT`: Connection timeout in ms (default: 2000)

### 5. Verification
After switching to PostgreSQL, verify:
- All API endpoints work correctly
- Data persistence functions as expected
- Performance benchmarks meet requirements
- Backup and restore procedures work

## AI Enhancement Features

The AI retrieval system includes several built-in enhancements:

### 1. Dual-Level Caching
- **Query Result Cache**: LRU cache storing final processed results (200 entries)
- **Python Process Cache**: LRU cache avoiding re-spawning Python process for identical queries (100 entries)
- Automatic cache invalidation based on LRU policy

### 2. Query Normalization
- Trims and lowercases queries for consistent caching
- Empty queries return immediately
- Hash-based cache keys for reliable lookup

### 3. Result Validation & Post-Processing
- Filters out invalid or incomplete results
- Ensures scores are valid numbers between 0-1
- Limits results to top 4 most relevant entries
- Preserves all original metadata domains

### 4. Cache Management
- `clearRetrieverCache()`: Clears both cache levels
- `getRetrieverCacheStats()`: Monitor cache hit rates and sizes
- Automatic size-based eviction prevents memory leaks

### 5. Performance Characteristics
- Cache hits return results in <1ms
- Cache misses involve Python process spawn (~50-100ms typical)
- Memory usage bounded by cache sizes
- Thread-safe for concurrent access

### Monitoring & Tuning
Monitor cache effectiveness with:
```javascript
const { getRetrieverCacheStats } = require('./server/retriever');
// Check stats periodically to tune cache sizes
```

Adjust cache sizes in `retriever.js` if needed:
- Increase for frequently repeated queries
- Decrease for memory-constrained environments
- Consider persistent cache (Redis) for multi-instance deployments