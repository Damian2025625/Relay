import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sendEmail } from "@/lib/mail";
import { inviteEmail } from "@/lib/mail/invite-template";
import { getAccess, can, ACTIONS, normalizeRole } from "@/lib/permissions";
import { invitableRoles } from "@/lib/invite-roles";
import { notifyWorkspace } from "@/lib/pusher";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { workspaceId, emails, role } = await request.json();

    if (!workspaceId || !emails?.length) {
      return NextResponse.json(
        { error: "Workspace and at least one email are required." },
        { status: 400 }
      );
    }

    const access = await getAccess(workspaceId, session.userId);
    if (!access || !can(access.role, ACTIONS.INVITE_MEMBERS)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    });

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
    }

    const allowedRoles = invitableRoles(access.role);
    if (!allowedRoles.length) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (role && !allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: `You don't have permission to invite members as ${role}.` },
        { status: 403 }
      );
    }

    const inviteRole = role || (allowedRoles.includes("editor") ? "editor" : allowedRoles[0]);

    const inviter = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true },
    });

    const results = [];

    for (const email of emails) {
      const existingMember = await prisma.member.findFirst({
        where: { workspaceId, email },
      });

      if (existingMember) {
        results.push({ email, status: "already_invited" });
        continue;
      }

      const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      const token = randomBytes(32).toString("hex");

      await prisma.member.create({
        data: {
          email,
          workspaceId,
          role: inviteRole,
          userId: existingUser?.id || null,
          token,
          status: "pending",
        },
      });

      const acceptUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/invite/${token}`;

      await sendEmail({
        to: email,
        subject: `You're invited to ${workspace.name} | Relay`,
        html: inviteEmail({
          inviterName: inviter?.name,
          workspaceName: workspace.name,
          acceptUrl,
          hasAccount: !!existingUser,
          role: inviteRole,
        }),
      });

      results.push({ email, status: "invited" });

      // In-app notification if the invitee already has a Relay account
      if (existingUser?.id) {
        notify(existingUser.id, {
          type: NOTIFICATION_TYPES.INVITED,
          actorId: session.userId,
          data: { workspaceName: workspace.name, role: inviteRole },
        });
      }
    }

    notifyWorkspace(workspaceId, session.userId);

    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error("Invite error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
