export function validateRecoveryPassword(password: string, confirmation: string): string | null {
  if (password.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (password !== confirmation) return "Las contraseñas no coinciden.";
  return null;
}

export function recoveryRedirect(origin: string): string {
  return `${origin}/reset-password`;
}