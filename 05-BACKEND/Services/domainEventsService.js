/**
 * Focus Forge — Domain Events Service
 *
 * Responsibilities:
 * - Transactional domain event persistence
 * - In-process event subscription and dispatch
 * - Idempotency key tracking
 * - Decoupling domain logic from notification delivery
 */

import { eventQueries } from "../../06-DATABASE/Queries/eventQueries.js";

class DomainEventBus {
  constructor() {
    this.handlers = new Map();
  }

  /**
   * Subscribe to a domain event type.
   *
   * @param {string} type - e.g. "focus.session.completed", "tree.stage.advanced"
   * @param {Function} handler - callback receiving the domain event
   */
  subscribe(type, handler) {
    if (typeof type !== "string" || typeof handler !== "function") {
      throw new TypeError("Event type string and handler function are required.");
    }
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type).add(handler);

    return () => this.unsubscribe(type, handler);
  }

  unsubscribe(type, handler) {
    const set = this.handlers.get(type);
    if (set) {
      set.delete(handler);
      if (set.size === 0) this.handlers.delete(type);
    }
  }

  /**
   * Dispatch an event to all in-process listeners safely.
   */
  async dispatch(event) {
    if (!event || !event.type) return;

    const listeners = this.handlers.get(event.type);
    if (!listeners || listeners.size === 0) return;

    for (const listener of listeners) {
      try {
        await listener(event);
      } catch (error) {
        console.error(`[domain-events] Error in listener for ${event.type}:`, error.message);
      }
    }
  }

  /**
   * Persist event to database and dispatch in-process.
   * If a client transaction is passed, the event is recorded inside the transaction.
   */
  async recordAndDispatch(client, event) {
    if (!event) return null;

    let saved = null;
    if (client) {
      saved = await eventQueries.insertEvent(client, event);
    }

    // Dispatch to listeners asynchronously
    queueMicrotask(() => this.dispatch(event));

    return saved ?? event;
  }

  clear() {
    this.handlers.clear();
  }
}

export const domainEventBus = new DomainEventBus();
