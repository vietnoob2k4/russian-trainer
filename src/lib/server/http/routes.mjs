/**
 * Declarative API route metadata: single source of truth for allowed methods,
 * authentication requirements, permission checks, admin-study restrictions,
 * and database dependencies across `/api/*`.
 */
export const API_ROUTES = [
  { match: "/api/status", methods: ["GET"], auth: false },
  { match: "/api/blog", methods: ["GET"], auth: false },
  {
    match: "/api/auth/google",
    prefix: true,
    methods: ["GET", "POST"],
    auth: false,
  },
  {
    match: "/api/auth/",
    prefix: true,
    methods: ["GET", "POST"],
    auth: false,
  },
  {
    match: "/api/social/",
    prefix: true,
    methods: ["GET", "POST"],
    auth: false,
    needsDb: "social",
  },
  {
    match: "/api/feedback",
    methods: ["GET", "POST"],
    auth: false,
    needsDb: "feedback",
  },
  { match: "/api/assistant", methods: ["POST"], auth: false },
  { match: "/api/speech/tts", methods: ["GET"], auth: true },
  { match: "/api/assignments", methods: ["GET"], auth: true, study: true },
  { match: "/api/activity", methods: ["POST"], auth: true },
  { match: "/api/menu", methods: ["GET", "POST"], auth: true },
  {
    match: "/api/admin/",
    prefix: true,
    methods: ["GET", "POST"],
    auth: true,
  },
  { match: "/api/profile/avatar", methods: ["POST"], auth: true },
  { match: "/api/profile", methods: ["GET", "POST"], auth: true },
  { match: "/api/notifications", methods: ["POST"], auth: true },
  { match: "/api/push/", prefix: true, methods: ["GET", "POST"], auth: true },
  {
    match: "/api/chat/",
    prefix: true,
    methods: ["GET", "POST"],
    auth: true,
  },
  { match: "/api/db/", prefix: true, methods: ["POST"], auth: false },
  {
    match: "/api/exam/draft",
    methods: ["GET", "POST"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/preferences",
    methods: ["GET", "POST"],
    auth: true,
    needsDb: true,
  },
  {
    match: "/api/stats",
    methods: ["GET"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/mistakes",
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/vocab",
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/exams/seed",
    prefix: true,
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: true,
    permission: () => ["EXAM_SEED"],
  },
  {
    match: "/api/exams",
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/exam",
    methods: ["POST"],
    auth: true,
    study: true,
    permission: (body) => (body?.fresh ? ["EXAM_GENERATE"] : []),
    needsDb: (body) => body?.mode === "ai",
  },
  {
    match: "/api/check",
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: (body) => typeof body?.token === "string",
  },
  {
    match: "/api/grade",
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: (body) => typeof body?.token === "string",
  },
  {
    match: "/api/history",
    prefix: true,
    methods: ["POST"],
    auth: true,
    study: true,
    needsDb: true,
  },
  {
    match: "/api/speech/recording",
    methods: ["POST"],
    auth: true,
    study: true,
  },
  {
    match: "/api/speech/transcribe",
    methods: ["POST"],
    auth: true,
    study: true,
  },
  {
    match: "/api/recordings/",
    prefix: true,
    methods: ["GET"],
    auth: true,
    study: true,
  },
];

export function matchRoute(pathname) {
  return (
    API_ROUTES.find((route) =>
      route.prefix
        ? pathname.startsWith(route.match)
        : pathname === route.match,
    ) || null
  );
}

export function isStudyRoute(pathname) {
  return !!matchRoute(pathname)?.study;
}

export function requiredPermissionsFor(pathname, body) {
  const rule = matchRoute(pathname)?.permission;
  return rule ? rule(body) : [];
}

export function routeNeedsDatabase(pathname, body) {
  const rule = matchRoute(pathname)?.needsDb;
  if (typeof rule === "function") return rule(body);
  return Boolean(rule);
}
