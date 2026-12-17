import assert from "node:assert/strict";
import { mapPool } from "./map-pool";

async function main() {
  const order: number[] = [];
  const results = await mapPool([1, 2, 3, 4, 5], 2, async (n) => {
    order.push(n);
    await new Promise((r) => setTimeout(r, 5));
    return n * 10;
  });
  assert.deepEqual(results, [10, 20, 30, 40, 50]);
  assert.equal(order.length, 5);

  assert.deepEqual(await mapPool([], 4, async (n: number) => n), []);
  console.log("map-pool.test.ts: ok");
}

void main();
