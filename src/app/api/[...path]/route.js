import { revalidatePath } from "next/cache";
import { handleRequest } from "@/lib/server/runtime.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export const GET = handleRequest;

export async function POST(request) {
  const response = await handleRequest(request);
  if (new URL(request.url).pathname === "/api/admin/blog" && response.ok) {
    try {
      revalidatePath("/");
      revalidatePath("/blog/[slug]", "page");
    } catch {
      /* Cache revalidation is best-effort. */
    }
  }
  return response;
}
