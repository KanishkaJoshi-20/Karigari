import { paymentOutcome } from "../services/paymentOutcome";
import { payOrder, reconcileOrderPayment } from "../services/paymentService";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { getOrderDetails } from "../redux/slices/orderSlice";
import { getImageUrl } from "../utils/getImageUrl";

const OrderDetailsPage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [paying, setPaying] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const payLockRef = useRef(false);
  async function pay() {
    if (payLockRef.current) return;
    payLockRef.current = true;
    setPaying(true);
    try {
      const result = await payOrder(id);
      if (result?.outcome === "paid") {
        toast.success(order.paymentMethod === "RazorpayTest" ? "Test payment confirmed" : "Payment confirmed");
      } else if (result?.outcome === "closed") {
        toast.info(result.reason);
      } else if (result?.outcome === "failed") {
        toast.error(result.reason || "Payment failed. You can retry from this order.");
      } else {
        toast.info("Payment pending. You can retry from this order.");
      }
      dispatch(getOrderDetails(id));
    } catch (error) { toast.error(error.response?.data?.message || error.message || "Unable to confirm payment. Retry from this order."); }
    finally {
      payLockRef.current = false;
      setPaying(false);
    }
  }
  async function checkPaymentStatus() {
    if (payLockRef.current) return;
    payLockRef.current = true;
    setCheckingPayment(true);
    try {
      const status = await reconcileOrderPayment(id);
      toast.info(paymentOutcome(status).reason || (status.paid ? "Payment verified as Paid" : "Payment status: " + (status.status || "Pending")));
      dispatch(getOrderDetails(id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to check payment status right now.");
    } finally {
      payLockRef.current = false;
      setCheckingPayment(false);
    }
  }

  const { user } = useSelector((state) => state.auth);
  const { orderDetails: order, loading, error } = useSelector((state) => state.orders);

  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    dispatch(getOrderDetails(id));
  }, [dispatch, id, user, navigate]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 text-lg mb-4">{error}</p>
          <Link to="/my-orders" className="text-blue-600 hover:underline">← Back to My Orders</Link>
        </div>
      </div>
    );
  }

  if (!user || loading || order?._id !== id) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-600 text-lg">Loading order details...</p>
      </div>
    );
  }

  const status = order.isDelivered ? "Delivered" : order.fulfillmentStatus || "Placed";
  const statusColor = order.isDelivered
    ? "bg-green-100 text-green-700"
    : order.isPaid
    ? "bg-blue-100 text-blue-700"
    : "bg-yellow-100 text-yellow-700";

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-5xl mx-auto bg-white shadow-lg rounded-xl p-6">

        {/* Header */}
        <div className="flex justify-between items-start border-b pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold">Order Details</h1>
            <p className="text-gray-600 mt-1">Order ID: {order.orderReference || order._id}</p>
            <p className="text-gray-500 text-sm">
              {new Date(order.createdAt).toLocaleDateString("en-IN", {
                year: "numeric", month: "long", day: "numeric"
              })}
            </p>
          </div>
          <span className={`px-4 py-1 rounded-full text-sm font-medium ${statusColor}`}>
            {status}
          </span>
        </div>

        {/* Info Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Payment Info */}
          <div className="space-y-1.5">
            <h2 className="font-semibold text-lg mb-2">Payment Info</h2>
            {["RazorpayTest", "Razorpay"].includes(order.paymentMethod) && !order.isPaid && order.fulfillmentStatus !== "Cancelled" && (
              <div className="flex flex-wrap gap-2 mb-2">
                <button disabled={paying || checkingPayment} className="rounded bg-black px-4 py-2 text-white text-sm disabled:opacity-50" onClick={pay}>
                  {paying ? "Opening checkout..." : order.paymentResult?.status === "failed" ? "Retry Razorpay payment" : "Pay or resume checkout"}
                </button>
                <button type="button" disabled={paying || checkingPayment} className="rounded border px-3 py-2 text-sm disabled:opacity-50" onClick={checkPaymentStatus}>
                  {checkingPayment ? "Checking..." : "Check payment status"}
                </button>
              </div>
            )}
            {order.paymentResult?.refundStatus && (
              <p className="text-sm font-medium text-purple-700">
                {order.paymentResult.refundStatus}
                {order.paymentResult.refundedAmount ? ` · Rs ${(order.paymentResult.refundedAmount || 0) / 100} processed` : " · Refunds process within 5–7 business days"}
              </p>
            )}
            <p className="text-gray-700">
              <span className="font-medium">Method:</span> {order.paymentMethod}
            </p>
            <p className="text-gray-700">
              <span className="font-medium">Status:</span>{" "}
              {order.isPaid ? (
                <span className="text-green-600 font-medium">
                  Paid on {new Date(order.paidAt).toLocaleDateString()}
                </span>
              ) : order.paymentResult?.status === "failed" ? (
                <span className="text-red-600 font-medium">Failed{order.paymentResult?.failureReason ? ` (${order.paymentResult.failureReason})` : ""}</span>
              ) : order.paymentResult?.status === "expired" ? (
                <span className="text-gray-600 font-medium">Payment window expired</span>
              ) : order.fulfillmentStatus === "Cancelled" ? (
                <span className="text-gray-600 font-medium">Cancelled</span>
              ) : (
                <span className="text-amber-700 font-medium">Pending payment</span>
              )}
            </p>
            {order.paymentResult?.razorpayPaymentId && (
              <p className="text-gray-700 text-sm break-all">
                <span className="font-medium">Transaction ID:</span> {order.paymentResult.razorpayPaymentId}
              </p>
            )}
            {order.paymentResult?.razorpayOrderId && (
              <p className="text-gray-500 text-xs break-all">
                <span className="font-medium">Gateway Order ID:</span> {order.paymentResult.razorpayOrderId}
              </p>
            )}
          </div>

          {/* Shipping Info */}
          <div>
            <h2 className="font-semibold text-lg mb-2">Shipping Info</h2>
            <p>{order.shippingAddress?.recipientName}</p><p>{order.shippingAddress?.phone}</p>
            <p className="text-gray-700">
              <span className="font-medium">Address:</span>{" "}
              {order.shippingAddress?.address}
            </p>
            <p className="text-gray-700">
              {[order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.postalCode].filter(Boolean).join(", ")},{" "}
              {order.shippingAddress?.country}
            </p>
            {order.cancellationReason && <p>Cancellation reason: {order.cancellationReason}</p>}
            {order.statusHistory?.length > 0 && (
              <ol className="my-3 space-y-1 text-sm" aria-label="Order history">
                {order.statusHistory.map(entry => (
                  <li key={entry.stage}>{entry.stage} · <time dateTime={entry.at}>{new Date(entry.at).toLocaleString("en-IN")}</time></li>
                ))}
              </ol>
            )}
            {/^https:\/\//i.test(order.shipment?.trackingUrl || "") && (
              <a href={order.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline">Track with courier</a>
            )}
            {order.shipment?.trackingNumber && <p>Courier: {order.shipment.courier} · Tracking: {order.shipment.trackingNumber}</p>}
            {order.isDelivered && (
              <p className="text-green-600 mt-1 font-medium">
                Delivered on {new Date(order.deliveredAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>

        {/* Products Table */}
        <div>
          <h2 className="font-semibold text-lg mb-3">Products</h2>
          <div className="overflow-x-auto">
            <table className="w-full border rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr className="text-left text-gray-600 text-sm">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Unit Price</th>
                  <th className="py-3 px-4">Quantity</th>
                  <th className="py-3 px-4">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.orderItems.map((item, i) => (
                  <tr key={item.product || i} className="border-t">
                    <td className="py-3 px-4 flex items-center gap-4">
                      <img
                        src={getImageUrl(item.image)}
                        alt={item.name}
                        className="w-12 h-12 object-cover rounded"
                      />
                      <Link
                        to={`/product/${item.product}`}
                        className="text-blue-600 hover:underline"
                      >
                        {item.name}
                      </Link>
                    </td>
                    <td className="py-3 px-4">₹{item.price}</td>
                    <td className="py-3 px-4">{item.qty}</td>
                    <td className="py-3 px-4 font-medium">
                      ₹{item.price * item.qty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Order Summary */}
        <div className="mt-6 border-t pt-4">
          <div className="flex justify-end">
            <div className="w-64 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <span>₹{order.itemsPrice ?? (order.totalPrice - (order.shippingPrice ?? 0))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Shipping</span>
                <span>₹{order.shippingPrice ?? 0}</span>
              </div>
              <div className="flex justify-between font-semibold text-lg border-t pt-2">
                <span>Total</span>
                <span>₹{order.totalPrice}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Support & Policy Notice */}
        <div className="mt-6 rounded-lg bg-amber-50/70 border border-amber-200 p-4 text-sm text-gray-700 space-y-1">
          <p className="font-medium text-gray-900">Need help with this order?</p>
          <p>
            For cancellation requests (within 12–24 hours, subject to dispatch and customization status) or delivery queries, contact WhatsApp{" "}
            <a href={"https://wa.me/917803963389?text=" + encodeURIComponent("Please help with order " + (order.orderReference || order._id))} target="_blank" rel="noopener noreferrer" className="underline font-medium">+91 7803963389</a>
            {" "}or email{" "}
            <a href="mailto:kanakkhitoliya123@gmail.com" className="underline font-medium">kanakkhitoliya123@gmail.com</a>
            {" "}with Order ID <span className="font-semibold">{order.orderReference || order._id}</span>.
          </p>
          {order.isDelivered && (
            <p>
              For damaged, defective, or incorrect items, share a clear unboxing video on WhatsApp (+91 7803963389) within 48 hours of delivery. Approved refunds process within 5–7 business days.
            </p>
          )}
        </div>

        {/* Back Link */}
        <div className="mt-6">
          <Link
            to="/my-orders"
            className="text-blue-600 hover:underline font-medium"
          >
            ← Back to My Orders
          </Link>
        </div>

      </div>
    </div>
  );
};

export default OrderDetailsPage;
