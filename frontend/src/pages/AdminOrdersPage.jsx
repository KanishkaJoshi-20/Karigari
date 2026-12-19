import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { fetchAdminOrders } from "../redux/slices/adminSlice";
import api from "../api/axiosConfig";

const steps = ["Placed", "Confirmed", "Processing", "Ready to ship", "Shipped", "Delivered"];

function getPaymentBadge(order) {
  if (order.paymentResult?.refundStatus) {
    return { label: order.paymentResult.refundStatus, cls: "bg-purple-100 text-purple-800" };
  }
  if (order.paymentResult?.status === "captured_needs_refund") {
    return { label: "Paid (Needs refund)", cls: "bg-red-100 text-red-800" };
  }
  if (order.isPaid) {
    return { label: "Paid", cls: "bg-green-100 text-green-800" };
  }
  if (order.paymentResult?.status === "failed") {
    return { label: "Failed", cls: "bg-red-100 text-red-800" };
  }
  if (order.paymentResult?.status === "expired") {
    return { label: "Expired", cls: "bg-gray-100 text-gray-700" };
  }
  if (order.fulfillmentStatus === "Cancelled") {
    return { label: "Cancelled", cls: "bg-gray-100 text-gray-700" };
  }
  return {
    label: order.paymentMethod === "COD" ? "COD awaiting collection" : "Pending",
    cls: "bg-yellow-100 text-yellow-800",
  };
}

function PackingDetails({ order, refresh }) {
  const address = order.shippingAddress || {};
  const current = order.isDelivered ? "Delivered" : order.fulfillmentStatus || "Placed";
  const next = steps.includes(current) ? steps[steps.indexOf(current) + 1] : null;
  const badge = getPaymentBadge(order);
  const [reason, setReason] = useState("");
  const [courier, setCourier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const actionLockRef = useRef(false);

  async function update(action) {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setBusy(true);
    try {
      await api.put(`/admin/orders/${order._id}/${action}`, { status: next, courier, trackingNumber, trackingUrl, reason });
      window.dispatchEvent(new Event("orders:changed"));
      await refresh();
      toast.success("Order updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update order. Refresh and try again.");
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  }

  async function reconcilePayment() {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setBusy(true);
    try {
      const { data } = await api.post(`/admin/orders/${order._id}/reconcile-payment`);
      await refresh();
      toast.info(data.order?.paymentResult?.refundStatus || (data.paid ? "Payment verified" : data.status || "Pending"));
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to reconcile payment right now.");
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  }

  const canCancel =
    !order.isDelivered &&
    !["Shipped", "Cancelled"].includes(current) &&
    ((order.paymentMethod === "COD" && !order.isPaid) || ["RazorpayTest", "Razorpay"].includes(order.paymentMethod));

  return (
    <details className="rounded-lg border bg-white p-4">
      <summary className="cursor-pointer font-medium flex flex-wrap items-center gap-2">
        {order.adminUnread && <strong className="rounded bg-amber-100 px-2 text-sm text-amber-900">New payment</strong>}
        <span>{order.orderReference || order._id} · {current} · Rs {order.totalPrice}</span>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}>
          {badge.label}
        </span>
      </summary>
      {order.adminUnread && <button type="button" disabled={busy} onClick={() => update("read")} className="mt-3 underline">Mark as read</button>}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section>
          <h2 className="font-semibold">Ship to</h2>
          <p>{address.recipientName || "Recipient name missing from this order"}</p>
          <p>{address.address}</p>
          <p>{[address.city, address.state, address.postalCode, address.country].filter(Boolean).join(", ")}</p>
          <p>{address.phone || "Phone missing from this order"}</p>
          <p className="mt-2">Buyer: {order.user?.name || "Unavailable"} · {order.user?.email}</p>
        </section>
        <section>
          <h2 className="font-semibold">Pack & payment details</h2>
          <ul>{order.orderItems.map(item => <li key={item.product}>{item.qty} × {item.name} · Rs {item.price} each</li>)}</ul>
          {order.giftNote && <p>Gift note: {order.giftNote}</p>}
          <p className="mt-2">Shipping: Rs {order.shippingPrice ?? 0}</p>
          <p>{order.paymentMethod} · {badge.label}</p>
          {order.paymentResult?.razorpayPaymentId && (
            <p className="text-xs text-gray-600 break-all">Transaction ID: {order.paymentResult.razorpayPaymentId}</p>
          )}
          {order.paymentResult?.razorpayOrderId && (
            <p className="text-xs text-gray-500 break-all">Gateway Order ID: {order.paymentResult.razorpayOrderId}</p>
          )}
          {order.paymentResult?.failureReason && (
            <p className="text-xs text-red-600">Failure reason: {order.paymentResult.failureReason}</p>
          )}
          {order.isPaid && current === "Cancelled" && order.paymentResult?.refundStatus !== "Refunded" && (
            <p className="mt-2 text-sm text-amber-900">Check the payment in Razorpay before issuing a refund. Cancellation only returns stock. Reconcile to check the latest refund amount without issuing another refund.</p>
          )}
          {order.paymentResult?.refundStatus && (
            <p className="text-sm text-purple-700">
              {order.paymentResult.refundStatus}
              {order.paymentResult.refundedAmount ? ` · Rs ${(order.paymentResult.refundedAmount || 0) / 100} processed` : ""}
            </p>
          )}
          {order.shipment?.trackingNumber && <p>{order.shipment.courier} · {order.shipment.trackingNumber}</p>}
        </section>
      </div>
      {order.mail?.length > 0 && (
        <p className="mt-3 text-sm">Notifications: {order.mail.map(n => n.kind + " (" + n.stage + "): " + n.status).join(" · ")}</p>
      )}
      {next && !order.paymentResult?.refundStatus && (order.isPaid || order.paymentMethod === "COD") && (
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); update("fulfillment"); }}>
          {next === "Shipped" && (
            <>
              <label>Courier<input className="block border p-2" required maxLength={120} value={courier} onChange={e => setCourier(e.target.value)} /></label>
              <label>Tracking link (optional)<input type="url" placeholder="https://" className="block border p-2" maxLength={1024} value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} /></label>
              <label>Tracking number<input className="block border p-2" required maxLength={120} value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} /></label>
            </>
          )}
          <button disabled={busy} className="rounded bg-black px-4 py-2 text-white disabled:opacity-50 disabled:cursor-not-allowed">
            {busy ? "Updating..." : `Mark ${next.toLowerCase()}`}
          </button>
        </form>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {["RazorpayTest", "Razorpay"].includes(order.paymentMethod) && (
          <button type="button" disabled={busy} onClick={reconcilePayment} className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50">
            Reconcile Razorpay
          </button>
        )}
        {order.isDelivered && order.paymentMethod === "COD" && !order.isPaid && (
          <button type="button" disabled={busy} onClick={() => update("collection")} className="rounded border px-3 py-1.5 text-sm">
            Record cash received
          </button>
        )}
      </div>
      {canCancel && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-red-700">Cancel order</summary>
          <form onSubmit={e => {
            e.preventDefault();
            if (window.confirm("Cancel this order and return its items to stock?")) update("cancellation");
          }}>
            <label className="block mt-2 text-sm">
              Reason
              <input className="block w-full max-w-md rounded border p-2 mt-1" value={reason} onChange={e => setReason(e.target.value)} required maxLength={300} />
            </label>
            {order.isPaid && (
              <p className="text-xs text-amber-800 mt-1">
                This order is already paid via Razorpay. Cancelling restores stock and marks refund pending (process refund in Razorpay within 5–7 business days).
              </p>
            )}
            <button className="mt-2 underline text-sm disabled:opacity-50 disabled:cursor-not-allowed" disabled={busy}>
              {busy ? "Cancelling..." : "Confirm cancellation"}
            </button>
          </form>
        </details>
      )}
      {order.cancellationReason && <p className="mt-2 text-sm text-gray-600">Cancellation: {order.cancellationReason}</p>}
    </details>
  );
}

export default function AdminOrdersPage() {
  const dispatch = useDispatch();
  const { orders, loading, error } = useSelector(s => s.admin);
  const [query, setQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");

  useEffect(() => {
    dispatch(fetchAdminOrders());
  }, [dispatch]);

  const filtered = orders.filter((o) => {
    const matchesQuery = [o.orderReference, o._id, o.user?.name, o.paymentResult?.razorpayPaymentId, o.paymentResult?.razorpayOrderId]
      .some((v) => v?.toLowerCase().includes(query.trim().toLowerCase()));
    if (!matchesQuery) return false;
    if (paymentFilter === "unread") return o.adminUnread;
    if (paymentFilter === "paid") return o.isPaid && !o.paymentResult?.refundStatus;
    if (paymentFilter === "pending") return !o.isPaid && o.paymentResult?.status !== "failed" && o.fulfillmentStatus !== "Cancelled";
    if (paymentFilter === "failed") return !o.isPaid && o.paymentResult?.status === "failed";
    if (paymentFilter === "refund") return Boolean(o.paymentResult?.refundStatus) || o.paymentResult?.status === "captured_needs_refund";
    return true;
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Orders</h1>
        <button type="button" disabled={loading} className="underline" onClick={() => dispatch(fetchAdminOrders())}>Refresh orders</button>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <label className="block flex-1">
          Find an order
          <input
            className="block w-full rounded border p-2 mt-1"
            placeholder="Search reference, order ID, customer, or transaction ID"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
        <label className="block sm:w-56">
          Payment status
          <select
            className="block w-full rounded border p-2 mt-1 bg-white"
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="unread">New payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refund">Refunded / Needs review</option>
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p>Loading orders…</p>}
      {!loading && !error && !filtered.length && <p>No matching orders.</p>}
      {filtered.map(order => <PackingDetails key={order._id} order={order} refresh={() => dispatch(fetchAdminOrders()).unwrap()} />)}
    </div>
  );
}
