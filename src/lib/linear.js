const LINEAR_GRAPHQL = "https://api.linear.app/graphql";

export async function linearGraphQL(token, query, variables = {}) {
  const res = await fetch(LINEAR_GRAPHQL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors?.length) {
    const msg = json.errors?.[0]?.message || `Linear API ${res.status}`;
    throw new Error(msg);
  }
  return json.data;
}

export async function listLinearTeams(token) {
  const data = await linearGraphQL(
    token,
    `query {
      teams(first: 100) {
        nodes { id name key }
      }
    }`
  );
  return data?.teams?.nodes || [];
}

export async function listLinearIssues(token, teamId) {
  const data = await linearGraphQL(
    token,
    `query($teamId: String!) {
      team(id: $teamId) {
        issues(
          first: 100
          filter: { state: { type: { nin: ["completed", "canceled"] } } }
          orderBy: createdAt
        ) {
          nodes {
            id
            identifier
            title
            description
            url
            priority
            state { id name type }
          }
        }
      }
    }`,
    { teamId }
  );
  return data?.team?.issues?.nodes || [];
}

export async function updateLinearIssueState(token, issueId, targetType = "completed") {
  // Fetch the issue's team workflow states so we pick the right stateId
  const issueData = await linearGraphQL(
    token,
    `query($id: String!) {
      issue(id: $id) {
        id
        team {
          states {
            nodes { id name type }
          }
        }
      }
    }`,
    { id: issueId }
  );

  const states = issueData?.issue?.team?.states?.nodes || [];
  const match =
    states.find((s) => s.type === targetType) ||
    (targetType === "unstarted" ? states.find((s) => s.type === "backlog" || s.type === "triage") : null);

  if (!match) return null;

  const updated = await linearGraphQL(
    token,
    `mutation($id: String!, $stateId: String!) {
      issueUpdate(id: $id, input: { stateId: $stateId }) {
        success
        issue { id state { name type } }
      }
    }`,
    { id: issueId, stateId: match.id }
  );
  return updated?.issueUpdate?.issue || null;
}

export async function updateLinearIssueDescription(token, issueId, description) {
  return linearGraphQL(
    token,
    `mutation($id: String!, $description: String!) {
      issueUpdate(id: $id, input: { description: $description }) {
        success
      }
    }`,
    { id: issueId, description: description || "" }
  );
}

export async function addLinearComment(token, issueId, body) {
  return linearGraphQL(
    token,
    `mutation($issueId: String!, $body: String!) {
      commentCreate(input: { issueId: $issueId, body: $body }) {
        success
      }
    }`,
    { issueId, body }
  );
}
