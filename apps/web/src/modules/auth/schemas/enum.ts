export const UserStatusMap = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE"
} as const;

export type UserStatusEnum = typeof UserStatusMap[keyof typeof UserStatusMap];

export const UserRoleMap = {
  USER: "USER",
  ADMIN: "ADMIN"
} as const;

export type UserRoleEnum = typeof UserRoleMap[keyof typeof UserRoleMap];
