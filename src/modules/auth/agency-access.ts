import "server-only";

export function isAgencySignInEnabled() {
  return process.env.AGENCY_SIGN_IN_ENABLED === "true";
}
