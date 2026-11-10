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
  const rawToken = searchParams.get("token");
  if (!workspaceId && !rawToken) return NextResponse.json({ error: "workspaceId or token required." }, { status: 400 });

  let token = rawToken;
  if (!token && workspaceId) {
    // Only a member may read a workspace's stored GitHub token back out.
    const access = await getAccess(workspaceId, session.userId);
    if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const conn = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
    if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });
    token = conn.token;
  }

  try {
    const repos = await listRepos(token);
    return NextResponse.json({ repos });
  } catch (e) {
    console.error("GitHub repos failed:", e);
    return NextResponse.json({ error: "Failed to list repositories." }, { status: 500 });
  }
}
