import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { buildGoogleAuthUrl, googleIsConfigured } from "@/lib/google-calendar";

const secret = new TextEncoder().encode(process.env.JWT_SECRET || "relay-dev-secret-change-in-production");

/* Step 1 of the Google Calendar handshake: send the user to Google's consent
   screen with a signed state token that names the workspace being connected. */
export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!googleIsConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google Calendar is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the environment.",
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const state = await new SignJWT({ workspaceId, userId: session.userId, nonce: crypto.randomUUID() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(secret);

  return NextResponse.redirect(buildGoogleAuthUrl(state));
}
