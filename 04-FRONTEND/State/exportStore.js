import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * EXPORT STORE — data export, import, and wipe for Focus Forge.
 *
 * Handles three export formats:
 *   - **JSON**: Bundled blob containing forest, stats, achievements, shop,
 *     user identity, and appearance preferences. Backs up everything.
 *   - **CSV**: Sessions only — flattened rows of focus history for
 *     spreadsheet analysis.
 *   - **Import JSON**: Validates the imported schema against expected shape
 *     before restoring state into the appropriate stores.
 *   - **Clear All**: Wipes all localStorage keys matching `ff-*` plus
 *     resets every Zustand store to factory defaults.
 *
 * This store holds no persistent state of its own — it is purely
 * action-driven and uses `persist` only to satisfy the pattern and allow
 * potential future metadata (e.g. last export timestamp).
 *
 * @module State/exportStore
 */

// ── Storage key prefixes ────────────────────────────────────────────────────

/** All Focus Forge localStorage keys match this prefix. */
const FF_PREFIX = 'ff-';

/** Minimum set of top-level keys a valid import bundle must contain. */
const REQUIRED_IMPORT_KEYS = ['version', 'exportedAt', 'forest', 'stats', 'shop'];

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Read a Zustand-persisted blob from localStorage.
 * Returns the `.state` portion (unwrapped), or null if missing/corrupt.
 * @param {string} key
 * @returns {object|null}
 */
function readZustand(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Zustand persist v5 wraps as { state, version }. Unwrap to flat state.
    return parsed?.state ?? parsed;
  } catch {
    return null;
  }
}

/**
 * Serialize sessions to CSV-compatible rows.
 * @param {Array} sessions
 * @returns {string} CSV content (header + rows)
 */
function sessionsToCsv(sessions) {
  const header = 'id,outcome,minutes,startedAt,durationMinutes,planted';
  const rows = (sessions || []).map((s) =>
    [
      s.id,
      s.outcome,
      s.minutes,
      s.startedAt,
      s.durationMinutes ?? '',
      s.planted ? 'true' : 'false',
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

/**
 * Download a Blob as a file in the browser.
 * @param {string} filename
 * @param {string} content
 * @param {string} mime
 */
function downloadBlob(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Store ───────────────────────────────────────────────────────────────────

export const useExportStore = create(
  persist(
    (set, _get) => ({
      /** @type {string|null} ISO timestamp of last successful export. */
      lastExportedAt: null,

      // ── Export JSON ──────────────────────────────────────────────────────

      /**
       * Export all app state as a downloadable JSON bundle.
       * Schema:
       * ```json
       * { version: 1, exportedAt: "ISO", forest: {...}, stats: {...},
       *   shop: {...}, user: {...}, achievements: {...}, theme: {...},
       *   appearance: {...} }
       * ```
       * @returns {{filename: string, size: number}} info about the download.
       */
      exportJSON: () => {
        const bundle = {
          version: 1,
          exportedAt: new Date().toISOString(),
          forest: readZustand('ff-forest-v2'),
          stats: readZustand('ff-stats-v1'),
          shop: readZustand('ff-shop-v2'),
          user: readZustand('ff-user-v2'),
          achievements: readZustand('ff-achievements-v1'),
          theme: readZustand('ff-theme'),
          appearance: readZustand('ff-appearance-v1'),
        };

        const json = JSON.stringify(bundle, null, 2);
        const ts = new Date().toISOString().slice(0, 10);
        const filename = `focus-forge-backup-${ts}.json`;
        downloadBlob(filename, json);
        set({ lastExportedAt: bundle.exportedAt });
        return { filename, size: json.length };
      },

      // ── Export CSV ───────────────────────────────────────────────────────

      /**
       * Export focus sessions as CSV for spreadsheet analysis.
       * @returns {{filename: string, rows: number}} info about the download.
       */
      exportCSV: () => {
        const stats = readZustand('ff-stats-v1');
        const sessions = stats?.sessions || [];
        const csv = sessionsToCsv(sessions);
        const ts = new Date().toISOString().slice(0, 10);
        const filename = `focus-forge-sessions-${ts}.csv`;
        downloadBlob(filename, csv, 'text/csv');
        set({ lastExportedAt: new Date().toISOString() });
        return { filename, rows: sessions.length };
      },

      // ── Import JSON ──────────────────────────────────────────────────────

      /**
       * Import a previously-exported JSON bundle. Validates the schema
       * before writing — corrupt or wrong-version files are rejected.
       *
       * @param {string} jsonText - Raw JSON string from file input.
       * @returns {{ok: boolean, error?: string, restored?: string[]}} result.
       */
      importJSON: (jsonText) => {
        let bundle;
        try {
          bundle = JSON.parse(jsonText);
        } catch {
          return { ok: false, error: 'Invalid JSON.' };
        }

        // Schema validation
        if (!bundle || typeof bundle !== 'object') {
          return { ok: false, error: 'Import file is not a valid object.' };
        }
        if (bundle.version !== 1) {
          return { ok: false, error: `Unsupported export version: ${bundle.version}. Expected 1.` };
        }
        const missing = REQUIRED_IMPORT_KEYS.filter((k) => !(k in bundle));
        if (missing.length) {
          return { ok: false, error: `Missing required fields: ${missing.join(', ')}.` };
        }

        // Map bundle fields → localStorage keys
        const mapping = {
          forest: 'ff-forest-v2',
          stats: 'ff-stats-v1',
          shop: 'ff-shop-v2',
          user: 'ff-user-v2',
          achievements: 'ff-achievements-v1',
          theme: 'ff-theme',
          appearance: 'ff-appearance-v1',
        };

        const restored = [];
        for (const [field, storageKey] of Object.entries(mapping)) {
          if (!bundle[field]) continue;
          // Wrap back into Zustand-persist format: { state: ..., version: 0 }
          const blob = JSON.stringify({ state: bundle[field], version: 0 });
          try {
            localStorage.setItem(storageKey, blob);
            restored.push(field);
          } catch (e) {
            return { ok: false, error: `Storage write failed for ${field}: ${e.message}` };
          }
        }

        // Trigger a page reload so Zustand hydrates from the new values.
        // This is the simplest reliable path — partial hot-swap of live stores
        // is fragile and not worth the complexity.
        setTimeout(() => window.location.reload(), 100);
        return { ok: true, restored };
      },

      // ── Clear All Data ───────────────────────────────────────────────────

      /**
       * Wipe every Focus Forge localStorage key and reload.
       * Irreversible — the caller (SettingsPage) must show a confirmation
       * dialog and pass `confirmed` before this executes.
       * @param {boolean} [confirmed=false] - must be true to actually wipe.
       * @returns {boolean} true if wipe executed.
       */
      clearAllData: (confirmed = false) => {
        if (!confirmed) return false;

        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(FF_PREFIX)) keysToRemove.push(key);
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
        set({ lastExportedAt: null });
        setTimeout(() => window.location.reload(), 100);
        return true;
      },

      // ── Utility ──────────────────────────────────────────────────────────

      /**
       * Estimate total localStorage usage for Focus Forge keys (bytes).
       * @returns {{bytes: number, formatted: string}}
       */
      estimateStorageSize: () => {
        let bytes = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(FF_PREFIX)) {
            bytes += key.length + (localStorage.getItem(key)?.length || 0);
          }
        }
        const formatted = bytes < 1024
          ? `${bytes} B`
          : bytes < 1024 * 1024
            ? `${(bytes / 1024).toFixed(1)} KB`
            : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
        return { bytes, formatted };
      },

      /**
       * List all Focus Forge localStorage keys (for debugging).
       * @returns {Array<{key: string, size: number}>}
       */
      listStorageKeys: () => {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(FF_PREFIX)) {
            keys.push({ key, size: (localStorage.getItem(key) || '').length });
          }
        }
        return keys.sort((a, b) => b.size - a.size);
      },
    }),
    {
      name: 'ff-export-v1',
      partialize: (s) => ({ lastExportedAt: s.lastExportedAt }),
    },
  ),
);
