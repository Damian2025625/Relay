import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { putStoredFile, getStoredFile, deleteStoredFile } from "@/lib/storage";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];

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

    const userIdSafe = userId.replace(/[^a-zA-Z0-9]/g, "") || "unknown";

    let foundBuf = null;
    let foundExt = "jpeg";

    for (const ext of EXTENSIONS) {
      const buf = await getStoredFile(`avatars/${userIdSafe}.${ext}`);
      if (buf) {
        foundBuf = buf;
        foundExt = ext === "jpg" ? "jpeg" : ext;
        break;
      }
    }

    if (!foundBuf) {
      return NextResponse.json({ error: "Avatar not found" }, { status: 404 });
    }

    return new Response(foundBuf, {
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

    const userIdSafe = session.userId.replace(/[^a-zA-Z0-9]/g, "") || "unknown";

    await Promise.all(
      EXTENSIONS.map((otherExt) => deleteStoredFile(`avatars/${userIdSafe}.${otherExt}`))
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    await putStoredFile(`avatars/${userIdSafe}.${ext}`, buffer, mime);

    const avatarUrl = `/api/account/avatar?userId=${session.userId}&v=${Date.now()}`;

    await prisma.user.update({
      where: { id: session.userId },
      data: { avatar: avatarUrl },
    });

    return NextResponse.json({ success: true, avatarUrl });
  } catch (err) {
    console.error("Upload avatar error:", err);
    return NextResponse.json({ error: "Failed to upload avatar. Please try again." }, { status: 500 });
  }
}
