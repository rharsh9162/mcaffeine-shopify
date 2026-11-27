import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Lightweight persistent webhook delivery log + idempotency store.
 * Serializes writes in-process to prevent race conditions during burst deliveries.
 */
export function createWebhookStore(storeFilePath) {
  const resolvedPath = path.resolve(storeFilePath);
  let writeChain = Promise.resolve();

  async function readState() {
    try {
      const raw = await fs.readFile(resolvedPath, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        processedIds: Array.isArray(parsed.processedIds) ? parsed.processedIds : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
      };
    } catch (err) {
      if (err.code === 'ENOENT') {
        return { processedIds: [], events: [] };
      }
      throw err;
    }
  }

  async function writeState(state) {
    await fs.mkdir(path.dirname(resolvedPath), { recursive: true });
    await fs.writeFile(resolvedPath, JSON.stringify(state, null, 2), 'utf8');
  }

  function recordIfNew(deliveryId, eventRecord) {
    const task = writeChain.then(async () => {
      const state = await readState();
      if (state.processedIds.includes(deliveryId)) {
        return { duplicate: true, event: null };
      }

      state.processedIds.push(deliveryId);
      // Keep recent 500 event records bounded in JSON prototype store
      state.events.unshift(eventRecord);
      if (state.events.length > 500) {
        state.events = state.events.slice(0, 500);
      }
      if (state.processedIds.length > 2000) {
        state.processedIds = state.processedIds.slice(-2000);
      }

      await writeState(state);
      return { duplicate: false, event: eventRecord };
    });

    writeChain = task.catch(() => {});
    return task;
  }

  async function listEvents(limit = 50) {
    const state = await readState();
    return state.events.slice(0, limit);
  }

  return { recordIfNew, listEvents };
}
