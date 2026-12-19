import test from "node:test";
import assert from "node:assert/strict";
import { paymentOutcome } from "../src/services/paymentOutcome.js";

test("late capture never confirms a cancelled order or invites another payment", () => {
  assert.deepEqual(paymentOutcome({paid:true, cancelled:true, refundStatus:"Refund pending"}),
    {outcome:"closed", reason:"Order cancelled. Refund pending"});
  assert.equal(paymentOutcome({paid:true, status:"captured_needs_refund"}).outcome, "closed");
  assert.equal(paymentOutcome({paid:false, cancelled:true}).outcome, "closed");
  assert.equal(paymentOutcome({paid:true, refundStatus:"Refunded"}).outcome, "closed");
});

test("ordinary checkout can resume or finish", () => {
  assert.equal(paymentOutcome({paid:true, status:"captured"}).outcome, "paid");
  assert.equal(paymentOutcome({paid:false, status:"failed"}).outcome, "pending");
});
