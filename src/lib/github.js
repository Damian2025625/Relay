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
    createdAt: p.created_at,
    user: p.user?.login,
  }));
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
