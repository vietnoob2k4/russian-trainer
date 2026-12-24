import { revalidatePath } from "next/cache";
import { handleRequest } from "@/lib/server/runtime.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request, context) {
  const response = await handleRequest(request);
  const { section } = await context.params;
  if (section === "blog" && response.ok) {
    try {
      revalidatePath("/");
      revalidatePath("/blog/[slug]", "page");
    } catch {
      /* Cache revalidation is best-effort. */
    }
  }
  return response;
}
