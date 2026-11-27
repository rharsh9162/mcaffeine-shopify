/**
 * In-memory SSE subscriber hub for real-time activity feed updates.
 */
export function createSseHub() {
  const clients = new Set();

  function subscribe(res, storeIdFilter = null) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client = { res, storeIdFilter };
    clients.add(client);

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    return () => {
      clearInterval(keepAlive);
      clients.delete(client);
    };
  }

  function broadcast(activity) {
    const payload = `event: activity\ndata: ${JSON.stringify(activity)}\n\n`;
    for (const client of clients) {
      if (!client.storeIdFilter || client.storeIdFilter === activity.storeId) {
        client.res.write(payload);
      }
    }
  }

  return { subscribe, broadcast, clientCount: () => clients.size };
}
