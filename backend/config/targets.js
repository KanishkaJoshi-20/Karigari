export const stagingShop = "https://karigari-staging.onrender.com";
export const stagingApi = "https://karigari-api-staging.onrender.com";

export function databaseTarget(value) {
  try {
    const url = new URL(value);
    if (!["mongodb:", "mongodb+srv:"].includes(url.protocol) || !url.hostname ||
        !/^\/[a-zA-Z0-9_-]+$/.test(url.pathname) || url.hash) return null;
    // A connection option must not change the database selected by the path.
    for (const [key] of url.searchParams) if (/^dbname$/i.test(key)) return null;
    return { name: url.pathname.slice(1), host: url.hostname.toLowerCase() };
  } catch { return null; }
}

export function publicOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname) &&
      !/(^|[.-])(localhost|local|preview|staging|test|dev)([.-]|$)/i.test(url.hostname);
  } catch { return false; }
}

export function productionTarget(env) {
  const db = databaseTarget(env.MONGO_URI);
  return Boolean(db && db.name === env.PRODUCTION_DB_NAME &&
    !/(^|[_-])(dev|development|test|staging|sandbox|qa)([_-]|$)/i.test(db.name) &&
    !/localhost|^127\.|^\[|staging|^0\.0\.0\.0$/i.test(db.host) &&
    !/staging|preview|localhost/i.test(env.RENDER_EXTERNAL_HOSTNAME || "") &&
    publicOrigin(env.FRONTEND_URL));
}
