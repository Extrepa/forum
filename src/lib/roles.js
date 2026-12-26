export const ROLE_DRIPLET = 'user';
export const ROLE_DRIP_NOMAD = 'drip_nomad';
export const ROLE_MOD = 'mod';
export const ROLE_ADMIN = 'admin';

export function isAdminUser(user) {
  return !!user && user.role === ROLE_ADMIN;
}

export function isModeratorUser(user) {
  return !!user && (user.role === ROLE_MOD || user.role === ROLE_ADMIN);
}

export function isDripNomadUser(user) {
  return !!user && (user.role === ROLE_DRIP_NOMAD || user.role === ROLE_ADMIN);
}

export function roleDisplayLabel(role) {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized === ROLE_ADMIN) return 'Drip Warden';
  if (normalized === ROLE_MOD) return 'Drip Guardian';
  if (normalized === ROLE_DRIP_NOMAD) return 'Drip Nomad';
  return 'Driplet';
}

export function roleDisplayPluralLabel(role) {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized === ROLE_ADMIN) return 'Drip Wardens';
  if (normalized === ROLE_MOD) return 'Drip Guardians';
  if (normalized === ROLE_DRIP_NOMAD) return 'Drip Nomads';
  return 'Driplets';
}

export function roleColorVar(role) {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized === ROLE_ADMIN) return 'var(--role-admin)';
  if (normalized === ROLE_MOD) return 'var(--role-mod)';
  if (normalized === ROLE_DRIP_NOMAD) return 'var(--role-drip-nomad)';
  return 'var(--role-user)';
}

/** All signed-in members can message any other active member regardless of role. */
export function canMessageByRole(senderRole, recipientRole) {
  const valid = new Set([ROLE_DRIPLET, ROLE_DRIP_NOMAD, ROLE_MOD, ROLE_ADMIN]);
  const sender = senderRole || ROLE_DRIPLET;
  const recipient = recipientRole || ROLE_DRIPLET;
  return valid.has(sender) && valid.has(recipient);
}
