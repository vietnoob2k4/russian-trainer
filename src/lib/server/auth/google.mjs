import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { landingPathFor } from "../../shared/permissions.js";
import { publicOrigin } from "../http/request-origin.mjs";
import {
  accountCookie,
  accountToken,
  cookieValue,
  sessionKey,
} from "./accounts.mjs";

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const START_PATH = "/api/auth/google";
const CALLBACK_PATH = `${START_PATH}/callback`;
const COOKIE = "russo.google";
const FLOW_MS = 10 * 60 * 1000;

const random = () => randomBytes(32).toString("base64url");
/** `reason` is what the page tells the visitor, see client/google-login.js. */
const refusal = (reason) => Object.assign(new Error(reason), { reason });

function redirect(location, ...cookies) {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

/**
 * Sign-in with Google: the OpenID Connect authorization code flow with PKCE.
 * What has to be remembered while the visitor is at Google travels in a signed
 * cookie, so a restart of the server does not interrupt them.
 */
export function createGoogleLogin({ env, now, secret }) {
  const sign = (text) =>
    createHmac("sha256", secret)
      .update(`russo.google-login.v1:${text}`)
      .digest("base64url");
  const enabled = () => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  /** Lax, unlike the session cookie: Google sends the visitor back to us. */
  function flowCookie(request, flow) {
    const payload = flow
      ? Buffer.from(JSON.stringify(flow)).toString("base64url")
      : "";
    const secure = publicOrigin(request, env).startsWith("https:");
    return `${COOKIE}=${flow ? `${payload}.${sign(payload)}` : ""}; Path=${START_PATH}; HttpOnly; SameSite=Lax; Max-Age=${flow ? FLOW_MS / 1000 : 0}${secure ? "; Secure" : ""}`;
  }
  function readFlow(request) {
    const [payload, signature] = (cookieValue(request, COOKIE) || "").split(
      ".",
    );
    if (!payload || !signature) return null;
    const expected = sign(payload);
    if (
      signature.length !== expected.length ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    )
      return null;
    const flow = JSON.parse(Buffer.from(payload, "base64url").toString());
    return flow.expires > now() ? flow : null;
  }

  function start(request, user) {
    const linking = new URL(request.url).searchParams.has("link");
    if (linking && !user) return redirect("/login?google=expired");
    const flow = {
      state: random(),
      nonce: random(),
      verifier: random(),
      expires: now() + FLOW_MS,
      // The session cookie is Strict and stays behind when Google sends the
      // visitor back, so the flow itself knows whose account is being linked.
      ...(linking ? { session: sessionKey(accountToken(request)) } : {}),
    };
    const query = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: publicOrigin(request, env) + CALLBACK_PATH,
      response_type: "code",
      scope: "openid email profile",
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: createHash("sha256")
        .update(flow.verifier)
        .digest("base64url"),
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    return redirect(`${AUTHORIZE_URL}?${query}`, flowCookie(request, flow));
  }

  async function identify(request, code, flow) {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: flow.verifier,
        grant_type: "authorization_code",
        redirect_uri: publicOrigin(request, env) + CALLBACK_PATH,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (!response.ok)
      throw new Error(`Google answered ${response.status} ${data.error}`);
    // The token comes straight from Google over TLS, which stands in for
    // checking its signature (OpenID Connect Core, 3.1.3.7).
    const claims = JSON.parse(
      Buffer.from(data.id_token.split(".")[1], "base64url").toString(),
    );
    if (
      !ISSUERS.includes(claims.iss) ||
      claims.aud !== env.GOOGLE_CLIENT_ID ||
      claims.nonce !== flow.nonce ||
      !(claims.exp * 1000 > now()) ||
      typeof claims.sub !== "string" ||
      !claims.sub
    )
      throw new Error("The ID token is not meant for this sign-in");
    return {
      id: claims.sub,
      email: String(claims.email || ""),
      emailVerified: String(claims.email_verified) === "true",
      name: String(claims.name || ""),
    };
  }

  async function finish(request, { accounts, profile }, onSignIn) {
    const query = new URL(request.url).searchParams;
    const flow = readFlow(request);
    const done = flowCookie(request, null);
    try {
      if (!flow || query.get("state") !== flow.state) throw refusal("expired");
      if (query.has("error"))
        throw query.get("error") === "access_denied"
          ? refusal("cancelled")
          : new Error(`Google answered ${query.get("error")}`);
      const identity = await identify(request, query.get("code") || "", flow);
      if (flow.session) {
        const { id } = await accounts.linkGoogle(flow.session, identity);
        onSignIn?.({ kind: "google-link", userId: id });
        return redirect("/profile?google=linked", done);
      }
      const { user, created } = await accounts.loginWithGoogle(identity);
      if (created)
        await profile
          .saveProfile(user.id, {
            fullName: identity.name.slice(0, 80),
            email: identity.emailVerified ? identity.email : "",
          })
          .catch(() => {});
      const token = await accounts.createSession(user);
      onSignIn?.({
        kind: created ? "register" : "login-google",
        userId: user.id,
      });
      return redirect(
        landingPathFor(user),
        done,
        accountCookie(token, request, false, env),
      );
    } catch (error) {
      if (!error.reason)
        console.error("[russo] Google sign-in failed:", error.message);
      return redirect(
        `${flow?.session ? "/profile" : "/login"}?google=${error.reason || "failed"}`,
        done,
      );
    }
  }

  return {
    enabled,
    /**
     * Answers with redirects only: the browser itself opens these addresses.
     * `onSignIn` is told who signed in or linked their account.
     */
    async handle(request, { connection, user, rateLimited, onSignIn }) {
      if (!enabled() || !connection) return redirect("/login?google=failed");
      if (new URL(request.url).pathname !== CALLBACK_PATH)
        return start(request, user);
      if (rateLimited()) return redirect("/login?google=busy");
      return finish(request, connection, onSignIn);
    },
  };
}
