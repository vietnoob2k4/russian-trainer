import { handleRequest } from "@/lib/server/runtime.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = handleRequest;
export const POST = handleRequest;
