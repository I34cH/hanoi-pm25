import assert from "node:assert/strict";
import { test } from "node:test";
import { getHistory } from "./api.ts";

test("đọc file tĩnh khi có DATA_URL, và tự cắt đúng số ngày vì file luôn có 90 ngày", async (t) => {
  const days = Array.from({ length: 90 }, (_, i) => ({ date: i }));
  const fetched = t.mock.method(globalThis, "fetch", async () => Response.json({ days }));
  process.env.API_URL = "http://api";
  process.env.DATA_URL = "http://file/web-data";
  t.after(() => delete process.env.DATA_URL);

  assert.deepEqual(await getHistory(30), days.slice(60));
  assert.equal(fetched.mock.calls[0].arguments[0], "http://file/web-data/api/history?days=30");
});
