import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { listRepos } from "@/lib/github";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  const access = await getAccess(workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const conn = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });

  try {
    const repos = await listRepos(conn.token);
    return NextResponse.json({ repos });
  } catch (e) {
    console.error("GitHub repos failed:", e);
    return NextResponse.json({ error: "Failed to list repositories." }, { status: 500 });
  }
}
