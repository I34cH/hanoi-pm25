import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { PUBLIC_TAG } from "@/lib/api";

function allowed(request: Request): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!secret || !sent) return false;
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(sent), digest(secret));
}

/** Job hằng ngày gọi sau khi phát hành (FR18, FR48). Trang được dựng lại ở lần mở kế tiếp. */
export async function POST(request: Request) {
  if (!allowed(request)) return Response.json({ detail: "Sai mã" }, { status: 401 });

  // "max": khách vẫn nhận bản cũ cho tới khi dựng xong bản mới, nên API hỏng giữa chừng cũng không ra trang lỗi.
  revalidateTag(PUBLIC_TAG, "max");
  return Response.json({ revalidated: true });
}
