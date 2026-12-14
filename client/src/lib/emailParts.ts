/**
 * Splits an email made by composeMessage into its subject and body, so each can be copied on its own.
 * Returns null for anything that is not an email (a chat message has no subject line).
 */
export function splitEmail(message: string): { subject: string; body: string } | null {
  const m = /^Subject: ([^\n]*)\n\n([\s\S]*)$/.exec(message);
  return m ? { subject: m[1], body: m[2] } : null;
}