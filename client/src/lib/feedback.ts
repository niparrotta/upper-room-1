export function parseApiError(err: unknown, fallback = "Something went wrong. Try again."): string {
  const raw = (err instanceof Error ? err.message : String(err ?? ''));

  if (raw.includes('Limit reached for this friend') || raw.includes('already encouraged')) {
    return "You've already encouraged them today. Come back tomorrow.";
  }
  if (raw.includes('Daily encouragement limit')) {
    return "You've reached your encouragement limit for today. Come back tomorrow.";
  }
  if (raw.includes('already taken') || raw.includes('Username already')) {
    return "That username is already taken. Try a different one.";
  }
  if (raw.includes('429')) {
    return "You've reached your limit for now. Come back tomorrow.";
  }
  if (raw.includes('401') || raw.includes('Unauthorized')) {
    return "Please sign in to continue.";
  }

  return fallback;
}
