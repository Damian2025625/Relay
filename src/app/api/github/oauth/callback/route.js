import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import prisma from "@/lib/prisma";
import { resolveGithubTargetBoard } from "@/lib/github-sync";

function getSecret() {
  const secret = process.env.JWT_SECRET || "relay-dev-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (error || !code || !state) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=denied`);
  }

  let stateData;
  try {
    const verified = await jwtVerify(state, getSecret());
    stateData = verified.payload;
  } catch {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=bad_state`);
  }

  const { workspaceId, redirectUri } = stateData;
  if (!workspaceId) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=missing_workspace`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID || "",
        client_secret: process.env.GITHUB_CLIENT_SECRET || "",
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("GitHub OAuth token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=token_failed`);
    }

    const accessToken = tokenData.access_token;

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
      },
    });
    const ghUser = await userRes.json().catch(() => ({}));

    const reposRes = await fetch("https://api.github.com/user/repos?sort=updated&per_page=1", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
      },
    });
    const repos = await reposRes.json().catch(() => []);
    const defaultRepo = Array.isArray(repos) && repos.length > 0 ? repos[0] : null;

    const repoOwner = defaultRepo ? defaultRepo.owner?.login : ghUser.login || "";
    const repoName = defaultRepo ? defaultRepo.name : "";

    const existing = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
    const targetBoardId = await resolveGithubTargetBoard(workspaceId, existing?.boardId);

    await prisma.GitHubConnection.upsert({
      where: { workspaceId },
      update: {
        token: accessToken,
        repoOwner,
        repoName,
        ...(targetBoardId && { boardId: targetBoardId }),
      },
      create: {
        workspaceId,
        token: accessToken,
        repoOwner,
        repoName,
        boardId: targetBoardId,
      },
    });

    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=connected`);
  } catch (err) {
    console.error("GitHub OAuth callback error:", err);
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?github=error`);
  }
}
