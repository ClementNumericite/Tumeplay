import type { Access, FieldAccess, PayloadRequest } from "payload";

export const ROLES = ["admin", "contenu", "pilotage"] as const;
export type Role = (typeof ROLES)[number];

type RequestUser = PayloadRequest["user"];

export function staffRole(user: RequestUser): Role | null {
  return user?.collection === "users" ? user.role : null;
}

export function isStaff(user: RequestUser): boolean {
  return staffRole(user) !== null;
}

export function hasRole(user: RequestUser, ...roles: readonly Role[]): boolean {
  const role = staffRole(user);
  return role !== null && roles.includes(role);
}

const roles =
  (...allowed: readonly Role[]): Access =>
  ({ req }) =>
    hasRole(req.user, ...allowed);

export const anyone: Access = () => true;
export const nobody: Access = () => false;
export const admin = roles("admin");
export const editors = roles("admin", "contenu");
export const supervisors = roles("admin", "pilotage");
export const staff = roles("admin", "contenu", "pilotage");

export const adminOrSelf: Access = ({ req }) => {
  if (hasRole(req.user, "admin")) return true;
  if (req.user?.collection === "users") return { id: { equals: req.user.id } };
  return false;
};

export const staffPanel = ({ req }: { req: PayloadRequest }): boolean => isStaff(req.user);

export const adminField: FieldAccess = ({ req }) => hasRole(req.user, "admin");
export const nobodyField: FieldAccess = () => false;
