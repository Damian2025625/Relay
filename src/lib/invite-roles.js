export const INVITABLE_ROLES = {
  owner: ["admin", "editor", "viewer"],
  admin: ["editor", "viewer"],
  editor: ["viewer"],
  viewer: [],
};

export function invitableRoles(role) {
  return INVITABLE_ROLES[role] || [];
}
