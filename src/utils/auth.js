const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  return emailPattern.test(String(value).trim());
}

export function getAuthErrorMessage(
  error,
  fallback = "Something went wrong. Please try again."
) {
  const message = error?.message ?? "";
  const code = error?.code ?? "";

  if (
    code === "invalid_credentials" ||
    /invalid login credentials/i.test(message)
  ) {
    return "Email or password is incorrect.";
  }

  if (
    code === "email_not_confirmed" ||
    /email not confirmed/i.test(message)
  ) {
    return "Please confirm your email address before signing in. Check your inbox for the confirmation link.";
  }

  if (
    code === "user_already_exists" ||
    /already registered|already been registered/i.test(message)
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (
    code === "weak_password" ||
    /password should be at least|password is too weak/i.test(message)
  ) {
    return "Choose a stronger password with at least 8 characters.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    /email rate limit exceeded|email sending rate limit/i.test(message)
  ) {
    return "Too many confirmation emails were requested. Please wait up to an hour before trying again.";
  }

  if (
    code === "over_request_rate_limit" ||
    /too many requests|rate limit/i.test(message)
  ) {
    return "Too many attempts. Please wait a minute and try again.";
  }

  if (/email address not authorized/i.test(message)) {
    return "We couldn't send the confirmation email to that address. Please contact support.";
  }

  if (/failed to fetch|network ?error/i.test(message)) {
    return "We couldn't reach the authentication service. Check your connection and try again.";
  }

  return message || fallback;
}
