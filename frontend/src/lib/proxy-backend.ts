// frontend/lib/proxy-backend.ts
import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

export async function proxyToBackend(req: NextRequest, backendPath: string) {
  const authorization = req.headers.get("authorization");

  if (!authorization) {
    return NextResponse.json(
      { detail: "Missing Authorization header" },
      { status: 401 },
    );
  }

  const body = await req.text();

  try {
    const res = await fetch(`${BACKEND_URL}${backendPath}`, {
      method: req.method,
      headers: {
        "Content-Type": req.headers.get("content-type") ?? "application/json",
        Authorization: authorization,
      },
      body: req.method === "GET" ? undefined : body,
      cache: "no-store",
    });

    const responseText = await res.text();

    return new NextResponse(responseText, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        detail: `Backend unreachable at ${BACKEND_URL}: ${
          err instanceof Error ? err.message : "Unknown error"
        }`,
      },
      { status: 502 },
    );
  }
}
