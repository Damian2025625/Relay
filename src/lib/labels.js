import prisma from "@/lib/prisma";
import { DEFAULT_LABELS } from "@/lib/label-defaults";

export { DEFAULT_LABELS, LABEL_COLORS } from "@/lib/label-defaults";

export async function seedBoardLabels(boardId) {
  await prisma.label.createMany({
    data: DEFAULT_LABELS.map((l, i) => ({
      ...l,
      position: i,
      boardId,
    })),
  });
}

// Returns the board's labels, seeding the defaults on first access (backfill for older boards)
export async function getBoardLabels(boardId) {
  let labels = await prisma.label.findMany({
    where: { boardId },
    orderBy: { position: "asc" },
  });
  if (labels.length === 0) {
    await seedBoardLabels(boardId);
    labels = await prisma.label.findMany({
      where: { boardId },
      orderBy: { position: "asc" },
    });
  }
  return labels;
}
