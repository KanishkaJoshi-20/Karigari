import test from "node:test";
import assert from "node:assert/strict";
import { sessionGuard } from "../src/redux/sessionGuard.js";

for (const change of ["auth/logout", "auth/login/fulfilled", "auth/register/fulfilled", "auth/adminLogin/fulfilled", "auth/setGoogleUser"]) {
  test("private responses cannot cross " + change, () => {
    const seen = [];
    const send = sessionGuard()(action => seen.push(action.type));
    const submit = (type, requestId, requestStatus) => send({ type, meta: { requestId, requestStatus } });
    submit("orders/getMyOrders/pending", "old", "pending");
    submit("wishlist/toggle/pending", "stale", "pending");
    send({ type: change });
    submit("orders/getMyOrders/fulfilled", "old", "fulfilled");
    submit("wishlist/toggle/rejected", "stale", "rejected");
    submit("cart/load/pending", "new", "pending");
    submit("cart/load/fulfilled", "new", "fulfilled");
    assert.deepEqual(seen, ["orders/getMyOrders/pending", "wishlist/toggle/pending", change, "cart/load/pending", "cart/load/fulfilled"]);
  });
}
