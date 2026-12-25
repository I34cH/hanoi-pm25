/** Thử bản build thật với API giả: header, trang dựng sẵn, làm mới, API hỏng. Chạy: npm run check (sau khi build). */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const WEB = "http://localhost:3100";
const API = "http://127.0.0.1:8001";
const SECRET = "chi-de-thu";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const env = { ...process.env, API_URL: API, REVALIDATE_SECRET: SECRET };
const web = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3100"], { env, stdio: "ignore" });

const state = async (name) => assert.equal((await fetch(`${API}/trang-thai?ten=${name}`)).status, 200);
const refresh = (headers = { Authorization: `Bearer ${SECRET}` }) => fetch(`${WEB}/revalidate`, { method: "POST", headers });
/** Mở trang tới khi thấy chữ cần tìm. Không lần mở nào được ra trang lỗi. */
async function eventually(text, path = "/") {
  for (let i = 0; i < 20; i++) {
    const response = await fetch(WEB + path);
    assert.equal(response.status, 200);
    if ((await response.text()).includes(text)) return i + 1;
    await wait(200);
  }
  assert.fail(`Không thấy "${text}" ở ${path}`);
}

try {
  for (let i = 0; ; i++) {
    if (await fetch(WEB).then(() => true, () => false)) break;
    assert.ok(i < 100, "next start không chạy");
    await wait(200);
  }
  await state("mac-dinh");
  await refresh();
  await eventually("39");

  const { headers } = await fetch(WEB);
  assert.match(headers.get("content-security-policy"), /frame-ancestors 'none'/);
  for (const name of ["strict-transport-security", "x-content-type-options", "referrer-policy", "permissions-policy"]) {
    assert.ok(headers.get(name), name);
  }
  assert.equal(headers.get("x-powered-by"), null);

  assert.equal((await refresh({})).status, 401);
  assert.equal((await refresh({ Authorization: "Bearer sai" })).status, 401);
  assert.equal((await fetch(`${WEB}/revalidate?secret=${SECRET}`)).status, 405);
  assert.equal((await fetch(`${WEB}/api/history?days=5`).then((r) => r.json())).days.length, 5);

  await state("o-nhiem-nang");
  assert.ok(!(await (await fetch(WEB)).text()).includes("162"), "trang đổi khi chưa ai gọi /revalidate");
  assert.equal((await refresh()).status, 200);
  console.log("Số mới hiện ở lần mở thứ", await eventually("162"));

  await state("hong");
  await refresh();
  for (let i = 0; i < 5; i++) {
    const response = await fetch(WEB);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes("162"), "API hỏng thì phải giữ bản cũ");
    await wait(300);
  }
  await state("chua-co-du-bao");
  await refresh();
  await eventually("Chưa có dự báo");
  await state("mac-dinh");
  await refresh();
  await eventually("39");
  console.log("Web chạy đúng");
} finally {
  web.kill();
}
