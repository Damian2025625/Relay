import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { listLinearTeams } from "@/lib/linear";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  const access = await getAccess(workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (access.role !== "owner" && access.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: owner or admin required." }, { status: 403 });
  }

  const conn = await prisma.linearConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });

  try {
    const teams = await listLinearTeams(conn.token);
    return NextResponse.json({ teams });
  } catch (e) {
    console.error("Linear teams failed:", e);
    return NextResponse.json({ error: "Failed to list Linear teams." }, { status: 500 });
  }
}
