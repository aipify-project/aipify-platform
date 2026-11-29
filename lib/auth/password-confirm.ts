export function passwordsConfirmReady(password: string, confirmPassword: string): boolean {
  return password.length >= 8 && confirmPassword.length > 0 && password === confirmPassword;
}
