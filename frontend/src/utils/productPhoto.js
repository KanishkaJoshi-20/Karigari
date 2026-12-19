export const missingPhoto = "/productImg/placeholder.svg";

export function productPhoto(value, origin) {
  if (typeof value !== "string" || value.length > 2048 || value.includes("\\")) return missingPhoto;
  if (value === "/uploads/sample.jpg") return missingPhoto;
  if (/^\/(uploads|productImg|images)\//.test(value) && !value.includes("..")) {
    return value.startsWith("/uploads/") ? origin + value : value;
  }
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return missingPhoto;
    return value.replace(/^http:/i, "https:");
  } catch { return missingPhoto; }
}

export function recoverPhoto(event) {
  const img = event.target;
  if (img.tagName !== "IMG" || img.getAttribute("src") === missingPhoto) return;
  img.removeAttribute("srcset");
  img.src = missingPhoto;
}
