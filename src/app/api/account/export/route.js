import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        createdAt: true,
        workspaces: {
          select: {
            id: true,
            name: true,
            createdAt: true,
            boards: {
              select: {
                id: true,
                name: true,
                description: true,
                createdAt: true,
                columns: {
                  select: { id: true, name: true, order: true },
                },
              },
            },
          },
        },
        assignedTasks: {
          select: {
            id: true,
            title: true,
            description: true,
            priority: true,
            status: true,
            dueDate: true,
            startDate: true,
            estimate: true,
            createdAt: true,
            board: { select: { name: true } },
            column: { select: { name: true } },
          },
        },
        createdNotes: {
          select: {
            id: true,
            title: true,
            content: true,
            isPinned: true,
            isArchived: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const exportData = {
      exportDate: new Date().toISOString(),
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
      workspaces: user.workspaces,
      tasks: user.assignedTasks,
      notes: user.createdNotes,
    };

    const filename = `relay-export-${new Date().toISOString().slice(0, 10)}.json`;

    return new Response(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("Account export error:", err);
    return NextResponse.json({ error: "Failed to export data." }, { status: 500 });
  }
}

