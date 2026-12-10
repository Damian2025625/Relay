const GITHUB_API = "https://api.github.com";

export async function githubFetch(token, path, options = {}) {
  const res = await fetch(`${GITHUB_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status}: ${body}`);
  }
  return res.json();
}

export async function listRepos(token) {
  const data = await githubFetch(token, "/user/repos?sort=updated&per_page=100");
  return data.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    owner: r.owner.login,
    name: r.name,
    private: r.private,
    htmlUrl: r.html_url,
  }));
}

export async function listIssues(token, owner, repo) {
  const data = await githubFetch(
    token,
    `/repos/${owner}/${repo}/issues?state=open&per_page=100&sort=created&direction=desc`
  );
  return data
    .filter((i) => !i.pull_request)
    .map((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      htmlUrl: i.html_url,
      body: i.body || null,
      labels: (i.labels || []).map((l) => ({ name: l.name, color: `#${l.color}` })),
      createdAt: i.created_at,
      user: i.user?.login,
    }));
}

export async function listPulls(token, owner, repo) {
  const data = await githubFetch(
    token,
    `/repos/${owner}/${repo}/pulls?state=open&per_page=100&sort=created&direction=desc`
  );
  return data.map((p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    htmlUrl: p.html_url,
    body: p.body || null,
    draft: p.draft,
    headRef: p.head?.ref || null,
    createdAt: p.created_at,
    user: p.user?.login,
  }));
}

export async function closeIssueOrPr(token, owner, repo, number, isPr = false) {
  const path = isPr ? `/repos/${owner}/${repo}/pulls/${number}` : `/repos/${owner}/${repo}/issues/${number}`;
  return githubFetch(token, path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state: "closed" }),
  });
}

export async function reopenIssueOrPr(token, owner, repo, number, isPr = false) {
  const path = isPr ? `/repos/${owner}/${repo}/pulls/${number}` : `/repos/${owner}/${repo}/issues/${number}`;
  return githubFetch(token, path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state: "open" }),
  });
}

export async function addIssueComment(token, owner, repo, number, commentBody) {
  return githubFetch(token, `/repos/${owner}/${repo}/issues/${number}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body: commentBody }),
  });
}

export async function updateIssueBody(token, owner, repo, number, body) {
  return githubFetch(token, `/repos/${owner}/${repo}/issues/${number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body: body || "" }),
  });
}

export async function testToken(token) {
  try {
    const user = await githubFetch(token, "/user");
    return { ok: true, login: user.login, name: user.name };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export function verifyWebhookSignature(payload, signature, secret) {
  const crypto = require("crypto");
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(payload).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
