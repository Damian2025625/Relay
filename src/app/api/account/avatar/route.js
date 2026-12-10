import { NextResponse } from "next/server";
import { writeFile, readFile, unlink, mkdir } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const AVATAR_DIR = path.join(process.cwd(), "uploads", "avatars");
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    let userId = searchParams.get("userId");

    if (!userId) {
      const session = await getSession(request);
      userId = session?.userId;
    }

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    // Resolve avatar path and enforce containment within AVATAR_DIR to prevent path traversal
    const userIdSafe = userId.replace(/[^a-zA-Z0-9]/g, "") || "unknown";
    const targetPath = path.resolve(AVATAR_DIR, `${userIdSafe}.jpeg`);
    const isSafe = targetPath.startsWith(path.resolve(AVATAR_DIR) + path.sep) || targetPath === path.resolve(AVATAR_DIR);

    if (!isSafe) {
      return NextResponse.json({ error: "Invalid avatar request." }, { status: 400 });
    }

    // Try finding the saved avatar file
    const extensions = ["jpg", "jpeg", "png", "webp", "gif"];
    let foundPath = null;
    let foundExt = "jpeg";

    for (const ext of extensions) {
      const testPath = path.resolve(AVATAR_DIR, `${userIdSafe}.${ext}`);
      if (testPath !== targetPath && !testPath.startsWith(path.resolve(AVATAR_DIR) + path.sep)) continue;
      try {
        const buf = await readFile(testPath);
        foundPath = buf;
        foundExt = ext === "jpg" ? "jpeg" : ext;
        break;
      } catch {}
    }

    if (!foundPath) {
      return NextResponse.json({ error: "Avatar not found" }, { status: 404 });
    }

    return new Response(foundPath, {
      headers: {
        "Content-Type": `image/${foundExt}`,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
      },
    });
  } catch (err) {
    console.error("Get avatar error:", err);
    return NextResponse.json({ error: "Failed to load avatar" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
    }

    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Please select an image file." }, { status: 400 });
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "Image file is too large (maximum 5MB)." }, { status: 400 });
    }

    const mime = file.type || "";
    if (!mime.startsWith("image/")) {
      return NextResponse.json({ error: "Only image files (JPG, PNG, WebP) are allowed." }, { status: 400 });
    }

    let ext = "jpg";
    if (mime.includes("png")) ext = "png";
    else if (mime.includes("webp")) ext = "webp";
    else if (mime.includes("gif")) ext = "gif";

    await mkdir(AVATAR_DIR, { recursive: true });

    // Clean up any existing avatar formats for this user
    for (const otherExt of ["jpg", "jpeg", "png", "webp", "gif"]) {
      try {
        await unlink(path.join(AVATAR_DIR, `${session.userId}.${otherExt}`));
      } catch {}
    }

    const targetPath = path.join(AVATAR_DIR, `${session.userId}.${ext}`);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(targetPath, buffer);

    const avatarUrl = `/api/account/avatar?userId=${session.userId}&v=${Date.now()}`;

    await prisma.user.update({
      where: { id: session.userId },
      data: { avatar: avatarUrl },
    });

    return NextResponse.json({ success: true, avatarUrl });
  } catch (err) {
    console.error("Upload avatar error:", err);
    return NextResponse.json({ error: "Failed to upload avatar." }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    for (const ext of ["jpg", "jpeg", "png", "webp", "gif"]) {
      try {
        await unlink(path.join(AVATAR_DIR, `${session.userId}.${ext}`));
      } catch {}
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: { avatar: null },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete avatar error:", err);
    return NextResponse.json({ error: "Failed to remove avatar." }, { status: 500 });
  }
}

