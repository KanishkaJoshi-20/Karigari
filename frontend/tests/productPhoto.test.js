import { test } from "node:test";
import assert from "node:assert/strict";
import { productPhoto, missingPhoto, recoverPhoto } from "../src/utils/productPhoto.js";

test("existing HTTPS photos survive and malformed values use the local fallback", () => {
  const url = "https://res.cloudinary.com/demo/image/upload/v1/item.jpg";
  assert.equal(productPhoto(url), url);
  for (const input of [null, {}, "javascript:alert(1)", "//site.invalid", "/uploads/sample.jpg", "data:image/svg+xml,x"]) {
    assert.equal(productPhoto(input), missingPhoto);
  }
});
test("a broken photo falls back once", () => {
  let changes = 0;
  const target = { tagName: "IMG", src: "broken", getAttribute() { return this.src; }, removeAttribute() { changes++; } };
  recoverPhoto({ target });
  recoverPhoto({ target });
  assert.equal(target.src, missingPhoto);
  assert.equal(changes, 1);
});
