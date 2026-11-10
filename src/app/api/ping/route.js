import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/* Lightweight health check. Hitting this endpoint wakes a suspended Neon compute,
   so you can bookmark it and click it before you start working after a long break. */
export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      database: "reachable",
      ms: Date.now() - startedAt,
      time: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        database: "unreachable",
        error: error?.code || error?.message || "Unknown error",
        ms: Date.now() - startedAt,
      },
      { status: 503 }
    );
  }
}
