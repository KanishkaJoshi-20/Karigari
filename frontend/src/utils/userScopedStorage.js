export const GUEST_CART_KEY = "karigari_guest_cart";
export const LEGACY_CART_KEY = "cartItems";
export const LEGACY_GIFT_NOTE_KEY = "karigari_gift_note";

export function purgeLegacySharedStorage() {
  try {
    localStorage.removeItem(LEGACY_CART_KEY);
    localStorage.removeItem(LEGACY_GIFT_NOTE_KEY);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export function readGuestCart() {
  purgeLegacySharedStorage();
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item?.product) : [];
  } catch {
    return [];
  }
}

export function writeGuestCart(items) {
  purgeLegacySharedStorage();
  try {
    if (!Array.isArray(items) || items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearGuestCartStorage() {
  purgeLegacySharedStorage();
  try {
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function getGiftNoteKey(userId) {
  return userId ? `karigari_gift_note_${userId}` : "karigari_gift_note_guest";
}

export function readGiftNote(userId) {
  purgeLegacySharedStorage();
  try {
    return localStorage.getItem(getGiftNoteKey(userId)) || "";
  } catch {
    return "";
  }
}

export function writeGiftNote(userId, note) {
  purgeLegacySharedStorage();
  try {
    const key = getGiftNoteKey(userId);
    if (!note) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, note);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearGiftNote(userId) {
  purgeLegacySharedStorage();
  try {
    localStorage.removeItem(getGiftNoteKey(userId));
  } catch {
    // Ignore storage access errors
  }
}
