export const fail = (message, status = 400, extra = {}) =>
  Object.assign(new Error(message), { status, ...extra });
