/**
 * Centralised server environment reader and validator.
 * Keeps every environment variable used across the backend documented in one place.
 */
export function readServerEnv(env = process.env) {
  const positiveNumber = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    nodeEnv: env.NODE_ENV || "development",
    publicOrigin: String(
      env.PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || "",
    ).trim(),
    trustedProxyHops: Math.max(
      1,
      Math.trunc(positiveNumber(env.TRUSTED_PROXY_HOPS, 1)),
    ),
    mongodb: {
      username: String(env.MONGODB_USERNAME || "").trim(),
      password: String(env.MONGODB_PASSWORD || ""),
      host: String(env.MONGODB_HOST || "cluster0.48ebnyh.mongodb.net").trim(),
      database: String(env.MONGODB_DB || "russian_trainer").trim(),
    },
    secrets: {
      examSecret: String(env.EXAM_SECRET || ""),
      recoveryKey: String(env.RECOVERY_KEY || ""),
      setupToken: String(env.SETUP_TOKEN || "").trim(),
    },
    openai: {
      apiKey: String(env.OPENAI_API_KEY || "").trim(),
      model: String(env.OPENAI_MODEL || "gpt-4.1-mini").trim(),
      transcribeModel: String(
        env.OPENAI_TRANSCRIBE_MODEL || "gpt-transcribe",
      ).trim(),
      forceAiGrading:
        env.FORCE_AI_GRADING === "true" || env.FORCE_AI_GRADING === true,
    },
    google: {
      clientId: String(env.GOOGLE_CLIENT_ID || "").trim(),
      clientSecret: String(env.GOOGLE_CLIENT_SECRET || "").trim(),
    },
    cloudinary: {
      url: String(env.CLOUDINARY_URL || "").trim(),
      cloudName: String(env.CLOUDINARY_CLOUD_NAME || "").trim(),
      apiKey: String(env.CLOUDINARY_API_KEY || "").trim(),
      apiSecret: String(env.CLOUDINARY_API_SECRET || "").trim(),
      folder:
        String(env.CLOUDINARY_UPLOAD_FOLDER || "russo-avatars").trim() ||
        "russo-avatars",
    },
    storage: {
      chatMb: positiveNumber(env.CHAT_STORAGE_MB, 200),
      socialMb: positiveNumber(env.SOCIAL_STORAGE_MB, 100),
    },
    rtc: {
      stunUrls: String(env.STUN_URLS || "stun:stun.l.google.com:19302").trim(),
      turnUrls: String(env.TURN_URLS || "").trim(),
      turnSecret: String(env.TURN_SECRET || "").trim(),
      turnUsername: String(env.TURN_USERNAME || "").trim(),
      turnCredential: String(env.TURN_CREDENTIAL || "").trim(),
    },
    devAdmin: {
      username: String(env.DEV_ADMIN_USERNAME || "").trim(),
      password: String(env.DEV_ADMIN_PASSWORD || ""),
    },
  };
}
