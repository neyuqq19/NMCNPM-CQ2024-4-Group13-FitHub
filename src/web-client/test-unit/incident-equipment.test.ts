import test from "node:test";
import assert from "node:assert/strict";
import { loadIncidentEquipment } from "../src/services/incident-equipment";

test("equipment details are reused across pages and concurrent loads", async () => {
  const cache = new Map<string, Promise<{ id: string }>>();
  const calls: string[] = [];
  const fetch = async (id: string) => {
    calls.push(id);
    return { id };
  };
  const [first, second] = await Promise.all([
    loadIncidentEquipment(["a", "a", "b"], cache, fetch),
    loadIncidentEquipment(["b", "c"], cache, fetch),
  ]);
  await loadIncidentEquipment(["a", "c"], cache, fetch);
  assert.deepEqual(calls, ["a", "b", "c"]);
  assert.equal(first.get("b"), second.get("b"));
});

test("a failed detail does not hide other tickets and can be retried", async () => {
  const cache = new Map<string, Promise<{ id: string }>>();
  let failed = false;
  const fetch = async (id: string) => {
    if (id === "b" && !failed) {
      failed = true;
      throw Error("offline");
    }
    return { id };
  };
  const first = await loadIncidentEquipment(["a", "b"], cache, fetch);
  assert.equal(first.get("a")?.id, "a");
  assert.equal(first.has("b"), false);
  assert.equal(cache.has("b"), false);
  const retried = await loadIncidentEquipment(["b"], cache, fetch);
  assert.equal(retried.get("b")?.id, "b");
});
