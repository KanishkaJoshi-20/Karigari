export function validImageUrl(value, cloud) {
  if (typeof value !== "string" || value.length > 2048 || /[\\\x00-\x1f]/.test(value)) return false;
  try {
    if (!cloud && /^\/productImg\/[^/]+$/i.test(value)) {
      return !/[/\\]/.test(decodeURIComponent(value.slice(12))) &&
        (/\.(png|jpe?g|webp|gif)$/i.test(value) || value === "/productImg/placeholder.svg");
    }
    const url = new URL(value);
    const [, account, resource, action, ...path] = url.pathname.split("/");
    return url.origin === "https://res.cloudinary.com" && !url.username && !url.password &&
      /^[a-z0-9_-]+$/i.test(account) && (!cloud || account === cloud) &&
      resource === "image" && action === "upload" && Boolean(path.at(-1));
  } catch { return false; }
}
