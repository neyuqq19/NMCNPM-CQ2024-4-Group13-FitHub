// Keep this cache in the inbox instance so it never survives a session change.
export async function loadIncidentEquipment<T>(
  ids: string[],
  cache: Map<string, Promise<T>>,
  fetch: (id: string) => Promise<T>,
): Promise<Map<string, T>> {
  const result = new Map<string, T>();
  await Promise.all(
    [...new Set(ids)].map(async (id) => {
      let pending = cache.get(id);
      if (!pending) {
        pending = fetch(id);
        cache.set(id, pending);
      }
      try {
        result.set(id, await pending);
      } catch {
        if (cache.get(id) === pending) cache.delete(id);
      }
    }),
  );
  return result;
}
