import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { viewId } = await params;
  const view = await prisma.savedView.findUnique({ where: { id: viewId } });
  if (!view) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (view.userId !== session.userId) {
    return NextResponse.json({ error: "This view belongs to someone else." }, { status: 403 });
  }

  await prisma.savedView.delete({ where: { id: viewId } });
  return NextResponse.json({ success: true });
}
