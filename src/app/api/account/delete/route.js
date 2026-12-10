import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { confirmation, password } = await request.json();

    if (confirmation !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm account deletion.' },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json({ error: "Password is required to delete your account." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return NextResponse.json({ error: "Incorrect password. Account was not deleted." }, { status: 400 });
    }

    // Cleanly delete user and cascade all dependencies
    await prisma.$transaction(async (tx) => {
      // Notes have createdById without cascade, delete them first
      await tx.note.deleteMany({ where: { createdById: user.id } });
      // Delete user: cascades workspaces, boards, sessions, preferences, etc.
      await tx.user.delete({ where: { id: user.id } });
    });

    const response = NextResponse.json({ success: true, message: "Account deleted." });
    response.cookies.set("session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json({ error: "Failed to delete account. Please try again." }, { status: 500 });
  }
}

