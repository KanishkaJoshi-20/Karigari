import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { fetchAdminOrders } from "../redux/slices/adminSlice";
import api from "../api/axiosConfig";

const steps = ["Placed", "Confirmed", "Processing", "Ready to ship", "Shipped", "Delivered"];
function PackingDetails({ order, refresh }) {
  const address = order.shippingAddress || {};
  const current = order.isDelivered ? "Delivered" : order.fulfillmentStatus || "Placed";
  const next = steps.includes(current) ? steps[steps.indexOf(current) + 1] : null;
  const [reason, setReason] = useState("");
  const [courier, setCourier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [busy, setBusy] = useState(false);
  async function update(action) {
    setBusy(true);
    try {
      await api.put(`/admin/orders/${order._id}/${action}`, { status: next, courier, trackingNumber, reason });
      await refresh();
      toast.success("Order updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update order. Refresh and try again.");
    } finally { setBusy(false); }
  }
  return <details className="rounded-lg border bg-white p-4">
    <summary className="cursor-pointer font-medium">{order.orderReference || order._id} · {current} · Rs {order.totalPrice}</summary>
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <section><h2 className="font-semibold">Ship to</h2>
        <p>{address.recipientName || "Recipient name missing from this order"}</p><p>{address.address}</p>
        <p>{[address.city, address.state, address.postalCode, address.country].filter(Boolean).join(", ")}</p>
        <p>{address.phone || "Phone missing from this order"}</p>
        <p className="mt-2">Buyer: {order.user?.name || "Unavailable"} · {order.user?.email}</p>
      </section>
      <section><h2 className="font-semibold">Pack these items</h2>
        <ul>{order.orderItems.map(item => <li key={item.product}>{item.qty} × {item.name} · Rs {item.price} each</li>)}</ul>
        {order.giftNote && <p>Gift note: {order.giftNote}</p>}
        <p className="mt-2">Shipping: Rs {order.shippingPrice ?? 0}</p>
        <p>{order.paymentMethod} · {order.isPaid ? "Paid" : order.paymentMethod === "COD" ? "Awaiting collection" : "Awaiting payment"}</p>
        {order.paymentResult?.refundStatus && <p>{order.paymentResult.refundStatus} · Rs {(order.paymentResult.refundedAmount || 0) / 100} processed</p>}
        {order.shipment?.trackingNumber && <p>{order.shipment.courier} · {order.shipment.trackingNumber}</p>}
      </section>
    </div>
    {order.mail?.length > 0 && <p className="mt-3 text-sm">Notifications: {order.mail.map(n => n.kind + " (" + n.stage + "): " + n.status).join(" · ")}</p>}
    {next && <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); update("fulfillment"); }}>
      {next === "Shipped" && <><label>Courier<input className="block border p-2" required maxLength={120} value={courier} onChange={e=>setCourier(e.target.value)} /></label>
        <label>Tracking number<input className="block border p-2" required maxLength={120} value={trackingNumber} onChange={e=>setTrackingNumber(e.target.value)} /></label></>}
      <button disabled={busy} className="rounded bg-black px-4 py-2 text-white">Mark {next.toLowerCase()}</button>
    </form>}
    {order.paymentMethod === "COD" && !order.isPaid && !order.isDelivered && !["Shipped", "Cancelled"].includes(current) &&
      <details className="mt-4"><summary>Cancel order</summary><form onSubmit={e => {
        e.preventDefault();
        if (window.confirm("Cancel this order and return its items to stock?")) update("cancellation");
      }}><label>Reason<input className="block rounded border p-2" value={reason} onChange={e=>setReason(e.target.value)} required maxLength={300}/></label>
      <button className="mt-2 underline" disabled={busy}>Confirm cancellation</button></form></details>}
    {order.cancellationReason && <p>Cancellation: {order.cancellationReason}</p>}
    {order.isDelivered && order.paymentMethod === "COD" && !order.isPaid && <button disabled={busy} onClick={()=>update("collection")} className="mt-4 rounded border px-3 py-2">Record cash received</button>}
  </details>;
}

export default function AdminOrdersPage() {
  const dispatch = useDispatch();
  const { orders, loading, error } = useSelector(s=>s.admin);
  const [query, setQuery] = useState("");
  useEffect(()=>{ dispatch(fetchAdminOrders()); },[dispatch]);
  const filtered = orders.filter(o => [o.orderReference, o._id, o.user?.name].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase())));
  return <div className="space-y-3"><h1 className="text-2xl font-bold">Orders</h1>
    <label className="block">Find an order<input className="block w-full rounded border p-2" value={query} onChange={e=>setQuery(e.target.value)} /></label>
    {error && <p role="alert">{error}</p>}{loading && <p>Loading orders…</p>}
    {!loading && !error && !filtered.length && <p>No matching orders.</p>}
    {filtered.map(order=><PackingDetails key={order._id} order={order} refresh={()=>dispatch(fetchAdminOrders()).unwrap()} />)}
  </div>;
}
