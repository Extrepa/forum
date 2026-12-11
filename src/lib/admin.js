import { getSessionUser } from './auth';
import { isAdminUser as isAdminUserByRole, isDripNomadUser, isModeratorUser } from './roles';

export function isAdminUser(user) {
  return isAdminUserByRole(user);
}

export function isModUser(user) {
  return isModeratorUser(user);
}

export function isDripNomad(user) {
  return isDripNomadUser(user);
}

export async function getSessionUserWithRole() {
  return getSessionUser();
}
