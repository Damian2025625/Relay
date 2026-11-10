import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sendEmail } from "@/lib/mail";
import { inviteEmail } from "@/lib/mail/invite-template";

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, invites } = await request.json();

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Workspace name is required." },
        { status: 400 }
      );
    }

    const workspace = await prisma.workspace.create({
      data: {
        name: name.trim(),
        userId: session.userId,
      },
    });

    // Send invites if any
    if (invites?.length) {
      const inviter = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { name: true },
      });

      for (const email of invites) {
        const existingUser = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });

        const token = randomBytes(32).toString("hex");

        await prisma.member.create({
          data: {
            email,
            workspaceId: workspace.id,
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
          }),
        });
      }
    }

    return NextResponse.json({ success: true, workspaceId: workspace.id });
  } catch (error) {
    console.error("Workspace error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
