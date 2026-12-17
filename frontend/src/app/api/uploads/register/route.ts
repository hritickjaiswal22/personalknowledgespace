// frontend/app/api/uploads/register/route.ts
import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/proxy-backend";

export async function POST(req: NextRequest) {
  return proxyToBackend(req, "/api/uploads/register");
}
