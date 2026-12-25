/** Extracts lowercase `@username` tokens present in `text`. */
export function extractMentionTokens(text) {
  if (!text?.includes("@")) return new Set();
  const tokens = new Set();
  for (const match of text.matchAll(/(?<![\w.-])@([\w.-]+)/g)) {
    const token = match[1].replace(/\.+$/, "").toLowerCase();
    if (token) tokens.add(token);
  }
  return tokens;
}

/** Filters `users` whose username appears as an `@mention` in `text`. */
export function mentionedUsers(text, users) {
  const tokens = extractMentionTokens(text);
  if (!tokens.size) return [];
  return users.filter(({ username }) =>
    tokens.has(String(username || "").toLowerCase()),
  );
}
