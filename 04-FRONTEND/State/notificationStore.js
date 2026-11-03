import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * NOTIFICATION STORE — in-app notification centre for Focus Forge.
 *
 * Persistent list of user-facing notifications separate from the transient
 * Toast system. Each notification is an immutable record with a read/unread
 * flag, timestamp, and severity type. The store provides a simple CRUD API
 * plus a computed `unreadCount` for badge rendering.
 *
 * Notifications accumulate and can be bulk-cleared. The list is capped at a
 * reasonable maximum (500) to prevent unbounded localStorage growth — older
 * entries are trimmed on insert.
 *
 * @module State/notificationStore
 */

// ── Constants ───────────────────────────────────────────────────────────────

/** Maximum notifications kept in storage. Excess is trimmed from oldest. */
const MAX_NOTIFICATIONS = 500;

/** Valid notification severity types. */
const VALID_TYPES = ['info', 'success', 'warning'];

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Generate a unique ID for a new notification (timestamp + random suffix). */
function generateId() {
  return `notif-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ── Store ───────────────────────────────────────────────────────────────────

export const useNotificationStore = create(
  persist(
    (set, get) => ({
      /**
       * Ordered list of notifications. Most recent first.
       * @type {Array<{id:string, title:string, body:string, read:boolean, createdAt:string, type:'info'|'success'|'warning'}>}
       */
      notifications: [],

      // ── Actions ────────────────────────────────────────────────────────────

      /**
       * Add a new notification and prepend to the list.
       * If the list exceeds `MAX_NOTIFICATIONS`, the oldest entries are
       * trimmed to stay within bounds.
       *
       * @param {{title: string, body: string, type?: 'info'|'success'|'warning'}} payload
       * @returns {string} the new notification's id
       */
      addNotification: ({ title, body, type = 'info' }) => {
        const safeType = VALID_TYPES.includes(type) ? type : 'info';
        const notif = {
          id: generateId(),
          title: String(title || '').trim() || 'Notification',
          body: String(body || '').trim(),
          read: false,
          createdAt: new Date().toISOString(),
          type: safeType,
        };

        set((s) => {
          const next = [notif, ...s.notifications];
          // Trim oldest if over cap
          return {
            notifications: next.length > MAX_NOTIFICATIONS
              ? next.slice(0, MAX_NOTIFICATIONS)
              : next,
          };
        });
        return notif.id;
      },

      /**
       * Mark a single notification as read by id.
       * @param {string} id - Notification id.
       * @returns {boolean} true if found and marked, false if not found.
       */
      markRead: (id) => {
        const { notifications } = get();
        const idx = notifications.findIndex((n) => n.id === id);
        if (idx === -1) return false;
        // Shallow-clone only the changed item to trigger Zustand reactivity
        const updated = notifications.map((n, i) =>
          i === idx ? { ...n, read: true } : n
        );
        set({ notifications: updated });
        return true;
      },

      /**
       * Mark every notification as read.
       * @returns {void}
       */
      markAllRead: () => {
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        }));
      },

      /**
       * Clear all notifications.
       * @returns {void}
       */
      clearAll: () => set({ notifications: [] }),

      /**
       * Remove a single notification by id.
       * @param {string} id
       * @returns {boolean} true if removed.
       */
      removeNotification: (id) => {
        const { notifications } = get();
        const idx = notifications.findIndex((n) => n.id === id);
        if (idx === -1) return false;
        set({ notifications: notifications.filter((_, i) => i !== idx) });
        return true;
      },

      /**
       * Remove all read notifications (cleanup action).
       * @returns {number} count removed.
       */
      clearRead: () => {
        const { notifications } = get();
        const unread = notifications.filter((n) => !n.read);
        const removed = notifications.length - unread.length;
        set({ notifications: unread });
        return removed;
      },

      // ── Computed getters ──────────────────────────────────────────────────

      /**
       * Number of unread notifications.
       * Intended as a computed getter — call via `get().unreadCount`.
       * @returns {number}
       */
      get unreadCount() {
        return get().notifications.filter((n) => !n.read).length;
      },

      /**
       * Get the most recent notification.
       * @returns {object|null}
       */
      get latestNotification() {
        const { notifications } = get();
        return notifications.length > 0 ? notifications[0] : null;
      },

      /**
       * Filter notifications by type.
       * @param {'info'|'success'|'warning'} type
       * @returns {Array}
       */
      getByType: (type) => get().notifications.filter((n) => n.type === type),

      // ── Utility ────────────────────────────────────────────────────────────

      /**
       * Add a convenience notification without typing the full shape.
       * @param {'info'|'success'|'warning'} type
       * @param {string} title
       * @param {string} [body]
       * @returns {string} notification id
       */
      notify: (type, title, body = '') => {
        return get().addNotification({ title, body, type });
      },
    }),
    {
      name: 'ff-notifications-v1',
      partialize: (s) => ({
        notifications: s.notifications.slice(0, MAX_NOTIFICATIONS),
      }),
    },
  ),
);
