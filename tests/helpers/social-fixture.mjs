import { ORIGIN, chatFixture } from "./chat-fixture.mjs";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

/**
 * The people of the chat's tests, who can also use the community, and a
 * `visitor` without an account.
 */
export async function socialFixture(t, options) {
  const f = await chatFixture(t, options);

  function withCommunity(person) {
    /** The response as `{ status, body }`. */
    person.ask = async (action, body = {}) => {
      const response = await person.fetch(`/api/social/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    };
    /** The answer to something that has to succeed. */
    person.act = async (action, body) => {
      const { status, body: answer } = await person.ask(action, body);
      if (status !== 200)
        throw new Error(
          `${person.username} ${action}: ${status} ${answer.error}`,
        );
      return answer;
    };
    person.publish = async (text, more = {}) =>
      (await person.act("publish", { text, audience: "members", ...more }))
        .post;
    person.comment = async (post, text, more = {}) =>
      (await person.act("comment", { post, text, ...more })).comment;
    /** The texts of a feed. */
    person.sees = async (feed = "all", more = {}) =>
      (await person.act("feed", { feed, ...more })).posts.map((p) => p.text);
    person.picture = async (bytes = PNG, query = {}) => {
      const response = await person.fetch(
        `/api/social/upload?${new URLSearchParams({ name: "a.png", ...query })}`,
        { method: "POST", body: bytes, duplex: "half" },
      );
      return { status: response.status, body: await response.json() };
    };
    /** Kinds and data of the notifications, the newest first. */
    person.bell = async () => {
      const response = await person.fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list" }),
      });
      return (await response.json()).rows.map(({ kind, data }) => ({
        kind,
        ...data,
      }));
    };
    return person;
  }

  for (const name of ["admin", "anna", "boris", "teacher", "olga"])
    withCommunity(f[name]);
  const visitor = withCommunity({
    username: "visitor",
    fetch: (path, init = {}) =>
      f.app.fetch(
        new Request(`${ORIGIN}${path}`, {
          ...init,
          headers: { origin: ORIGIN, ...init.headers },
        }),
        "203.0.113.9",
      ),
  });
  /** Makes two people friends. */
  async function befriend(a, b) {
    await a.act("befriend", { id: b.id });
    await b.act("befriend", { id: a.id });
  }
  return { ...f, visitor, befriend };
}
