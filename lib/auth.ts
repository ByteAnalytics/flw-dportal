import { User, UserRole } from "@/types";

export function normalizeUserRole(role?: string | null): UserRole | undefined {
  const normalizedRole = role?.toLowerCase();

  if (normalizedRole === UserRole.ADMIN) {
    return UserRole.ADMIN;
  }

  if (normalizedRole === UserRole.USER) {
    return UserRole.USER;
  }

  return undefined;
}

export function normalizeUser(user: User | null): User | null {
  if (!user) {
    return null;
  }

  const role = normalizeUserRole(user.role);

  return role ? { ...user, role } : user;
}

export function isAdminUser(user: Pick<User, "role"> | null | undefined): boolean {
  return normalizeUserRole(user?.role) === UserRole.ADMIN;
}
