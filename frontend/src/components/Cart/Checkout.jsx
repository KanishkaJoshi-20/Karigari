import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useSelector, useDispatch } from "react-redux";
import { createOrder } from "../../redux/slices/orderSlice";
import { clearCart, discardGuestCart, mergeGuestCart } from "../../redux/slices/cartSlice";
import api from "../../api/axiosConfig";
import { getUserProfile, updateUserProfile } from "../../redux/slices/authSlice";
import { payOrder } from "../../services/paymentService";
import { getImageUrl } from "../../utils/getImageUrl";
import { clearGiftNote, readGiftNote, writeGiftNote } from "../../utils/userScopedStorage";


const DEFAULT_SHIPPING_FEE = 70;
const DEFAULT_FREE_SHIPPING_THRESHOLD = 999;
const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/* ─── Sub-components defined OUTSIDE Checkout to prevent focus loss ─── */

const AddressForm = ({ shippingAddress, onChange, onSubmit, hasSavedAddress, onCancel }) => (
  <form onSubmit={onSubmit} className="space-y-4">
    <h3 className="text-lg font-medium">Contact Details</h3>

    <div>
      <label htmlFor="delivery-email" className="block text-gray-700">Email</label>
      <input
        type="email"
        id="delivery-email" name="email" readOnly
        value={shippingAddress.email}
        onChange={onChange}
        className="w-full p-2 border rounded"
      />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label htmlFor="delivery-firstName" className="block text-gray-700">First Name</label>
        <input
          type="text"
          id="delivery-firstName" name="firstName"
          value={shippingAddress.firstName}
          onChange={onChange}
          className="w-full p-2 border rounded"
        />
      </div>
      <div>
        <label htmlFor="delivery-lastName" className="block text-gray-700">Last Name</label>
        <input
          type="text"
          id="delivery-lastName" name="lastName"
          value={shippingAddress.lastName}
          onChange={onChange}
          className="w-full p-2 border rounded"
        />
      </div>
    </div>

    <div>
      <label htmlFor="delivery-phone" className="block text-gray-700">Phone</label>
      <input
        type="tel"
        id="delivery-phone" name="phone"
        value={shippingAddress.phone}
        onChange={onChange}
        className="w-full p-2 border rounded"
        required
      />
    </div>

    <h3 className="text-lg font-medium mt-6">Shipping Address</h3>

    <div>
      <label htmlFor="delivery-address" className="block text-gray-700">Address</label>
      <input
        type="text"
        id="delivery-address" name="address"
        value={shippingAddress.address}
        onChange={onChange}
        className="w-full p-2 border rounded"
        required
      />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label htmlFor="delivery-city" className="block text-gray-700">City</label>
        <input
          type="text"
          id="delivery-city" name="city"
          value={shippingAddress.city}
          onChange={onChange}
          className="w-full p-2 border rounded"
          required
        />
      </div>
      <div>
        <label htmlFor="delivery-postalCode" className="block text-gray-700">Postal Code</label>
        <input
          type="text"
          id="delivery-postalCode" name="postalCode" inputMode="numeric" autoComplete="postal-code"
          value={shippingAddress.postalCode}
          onChange={onChange}
          className="w-full p-2 border rounded"
          required
        />
      </div>
    </div>

    <label className="block">State / region
      <input name="state" required value={shippingAddress.state} onChange={onChange} className="w-full p-2 border rounded" />
    </label>
    <div>
      <label htmlFor="delivery-country" className="block text-gray-700">Country</label>
      <input
        type="text"
        id="delivery-country" name="country"
        value={shippingAddress.country}
        onChange={onChange}
        className="w-full p-2 border rounded"
        required
      />
    </div>

    <div className="flex gap-4 mt-6">
      <button
        type="submit"
        className="flex-1 bg-black text-white py-3 rounded hover:bg-gray-800 transition"
      >
        CONTINUE TO PAYMENT
      </button>
      {hasSavedAddress && (
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 bg-gray-200 text-gray-800 py-3 rounded hover:bg-gray-300 transition"
        >
          Cancel
        </button>
      )}
    </div>
  </form>
);

const SavedAddressView = ({ shippingAddress, onEdit, onContinue }) => (
  <div>
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-lg font-medium">Delivery Address</h3>
      <button
        type="button"
        onClick={onEdit}
        className="text-sm border border-black px-3 py-1 rounded hover:bg-black hover:text-white transition"
      >
        Update / Add New
      </button>
    </div>

    <div className="bg-gray-50 p-4 rounded-lg border space-y-1 mb-6">
      <p className="font-medium">
        {shippingAddress.firstName} {shippingAddress.lastName}
      </p>
      <p className="text-gray-600">{shippingAddress.address}</p>
      <p className="text-gray-600">
        {shippingAddress.city}, {shippingAddress.state} {shippingAddress.postalCode}
      </p>
      <p className="text-gray-600">{shippingAddress.country}</p>
      <p className="text-gray-500 text-sm">{shippingAddress.phone}</p>
      {shippingAddress.email ? (
        <p className="text-gray-500 text-sm">{shippingAddress.email}</p>
      ) : null}
    </div>

    <button
      type="button"
      onClick={onContinue}
      className="w-full bg-black text-white py-3 rounded hover:bg-gray-800 transition"
    >
      CONTINUE TO PAYMENT
    </button>
  </div>
);

const PaymentMethodView = ({ paymentsEnabled, paymentMethod, onMethodChange, onBack, onContinue }) => (
  <div>
    <h3 className="text-lg font-medium mb-4">Online Payment</h3>
    <div className="space-y-4">
      {paymentsEnabled ? (
        <label
          className={`block border p-4 rounded cursor-pointer ${
            paymentsEnabled ? "border-black bg-gray-50" : "border-gray-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <input
              type="radio"
              name="paymentMethod"
              value={paymentMethod}
              checked={paymentsEnabled}
              onChange={() => onMethodChange(paymentMethod)}
              className="w-5 h-5 accent-black"
            />
            <span className="font-medium">Razorpay Online Payment{paymentMethod === "RazorpayTest" && " (Test Mode)"}</span>
          </div>
          <p className="text-gray-500 text-sm mt-2 ml-8">
            Pay securely via UPI, cards, net banking, or wallets using Razorpay Standard Checkout. Cash on Delivery is not available.
          </p>
        </label>
      ) : (
        <div role="alert" className="border border-amber-300 bg-amber-50 text-amber-900 p-4 rounded text-sm">
          Online payments are unavailable. Refresh checkout or contact support for help.
        </div>
      )}
    </div>

    <div className="flex gap-4 mt-6">
      <button
        type="button"
        onClick={onBack}
        className="flex-1 bg-gray-200 text-gray-800 py-3 rounded hover:bg-gray-300 transition"
      >
        Back to Address
      </button>
      <button
        type="button"
        disabled={!paymentsEnabled}
        onClick={onContinue}
        className="flex-1 bg-black text-white py-3 rounded hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        CONTINUE TO REVIEW
      </button>
    </div>
  </div>
);

const ReviewOrderView = ({ shippingAddress, paymentMethod, creatingOrder, loading, cartItems, onBack, onPlaceOrder, onEditStep }) => (
  <div>
    <h3 className="text-lg font-medium mb-4">Review Your Order</h3>

    <div className="bg-gray-50 p-4 rounded-lg border mb-6">
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-semibold text-gray-700">Shipping to</h4>
        <button onClick={() => onEditStep(1)} className="text-sm text-blue-600 hover:underline">
          Edit
        </button>
      </div>
      <p className="text-gray-600 text-sm">
        {shippingAddress.firstName} {shippingAddress.lastName} <br />
        {shippingAddress.address}, {shippingAddress.city}, {shippingAddress.state} {shippingAddress.postalCode}
      </p>
    </div>

    <div className="bg-gray-50 p-4 rounded-lg border mb-6">
      <div className="flex justify-between items-start mb-2">
        <p className="mb-4 text-sm"><Link to="/policies" target="_blank" rel="noopener noreferrer" className="underline">Shipping, cancellations and refunds (opens in a new tab)</Link></p>
        <h4 className="font-semibold text-gray-700">Payment Method</h4>
        <button onClick={() => onEditStep(2)} className="text-sm text-blue-600 hover:underline">
          Edit
        </button>
      </div>
      <p className="text-gray-600 text-sm font-medium">
        {paymentMethod === "RazorpayTest" ? "Razorpay Online Payment (Test Mode)" : paymentMethod}
      </p>
    </div>

    <div className="flex gap-4 mt-6">
      <button
        type="button"
        onClick={onBack}
        disabled={creatingOrder}
        className="w-1/3 bg-gray-200 text-gray-800 py-3 rounded hover:bg-gray-300 transition disabled:opacity-50"
      >
        Back
      </button>
      <button
        type="button"
        onClick={onPlaceOrder}
        disabled={creatingOrder || loading || cartItems.length === 0}
        className="w-2/3 bg-black text-white py-3 rounded hover:bg-gray-800 transition disabled:opacity-50"
      >
        {creatingOrder || loading ? "PROCESSING..." : "PLACE ORDER"}
      </button>
    </div>
  </div>
);

/* ─── Main Checkout Component ─── */

const Checkout = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { user } = useSelector((state) => state.auth);
  const { cartItems, pendingGuestItems, merging } = useSelector((state) => state.cart);
  const { loading: creatingOrder } = useSelector((state) => state.orders);

  const [step, setStep] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [loading, setLoading] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const paymentsEnabled = Boolean(paymentMethod);
  const [shippingPolicy, setShippingPolicy] = useState({
    fee: DEFAULT_SHIPPING_FEE,
    freeThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
  });
  const activeOwner = user?._id || "guest";
  const [giftNoteState, setGiftNoteState] = useState(() => ({
    owner: activeOwner,
    text: readGiftNote(user?._id),
  }));
  const giftNote = giftNoteState.owner === activeOwner ? giftNoteState.text : readGiftNote(user?._id);
  const [saveAddress, setSaveAddress] = useState(false);
  const isSubmittingRef = useRef(false);
  const activeOrderRef = useRef(null);
  const loadedProfile = useRef(null);
  const [shippingAddress, setShippingAddress] = useState({
    email: "",
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
    phone: "",
  });

  useEffect(() => {
    if (!user) {
      toast.error("Please login to checkout");
      navigate("/login");
      return;
    }

  }, [user, navigate]);

  const userId = user?._id;
  const account = useRef(userId);
  useEffect(() => {
    account.current = userId;
    activeOrderRef.current = null;
    return () => { account.current = null; };
  }, [userId]);
  useEffect(() => {
    const controller = new AbortController();
    if (userId) {
      api.get("/orders/options", { signal: controller.signal }).then(({ data }) => {
        setPaymentMethod(data.paymentMethods?.find(m => ["RazorpayTest", "Razorpay"].includes(m)) || "");
        if (Number.isFinite(data.shippingFee) && Number.isFinite(data.freeShippingThreshold)) {
          setShippingPolicy({ fee: data.shippingFee, freeThreshold: data.freeShippingThreshold });
        }
      }).catch(() => {
        if (!controller.signal.aborted) {
          setPaymentMethod("");
          toast.error("Unable to check payment options. Refresh checkout to retry.");
        }
      });
      dispatch(getUserProfile());
    }
    return () => controller.abort();
  }, [dispatch, userId]);

  useEffect(() => {
    if (!user) {
      loadedProfile.current = null;
      return;
    }
    if (loadedProfile.current === user._id) return;
    loadedProfile.current = user._id;
    const nameParts = (user.name || "").trim().split(/\s+/).filter(Boolean);
    setIsEditingAddress(false);
    setShippingAddress({
      email: user.email || "",
      firstName: nameParts[0] || "",
      lastName: nameParts.slice(1).join(" ") || "",
      address: user.address || "",
      city: user.city || "",
      state: user.state || "",
      postalCode: user.postalCode || "",
      country: user.country || "India",
      phone: user.phone || "",
    });
  }, [user]);

  const subtotal = useMemo(
    () =>
      round2(
        cartItems.reduce(
          (acc, item) => acc + Number(item.price || 0) * Number(item.qty || 1),
          0
        )
      ),
    [cartItems]
  );
  const shippingCost = subtotal >= shippingPolicy.freeThreshold ? 0 : shippingPolicy.fee;
  const total = round2(subtotal + shippingCost);

  const hasSavedAddress = Boolean(
    shippingAddress.firstName && shippingAddress.state && shippingAddress.address &&
      shippingAddress.city &&
      shippingAddress.postalCode &&
      shippingAddress.country &&
      shippingAddress.phone
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setIsEditingAddress(true);
    setShippingAddress((prev) => ({ ...prev, [name]: value }));
  };

  const handleContinueToPayment = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (cartItems.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    if (isEditingAddress || !hasSavedAddress) {
      const requiredFields = ["firstName", "address", "city", "state", "postalCode", "country", "phone"];
      const missingField = requiredFields.find(
        (field) => !String(shippingAddress[field] || "").trim()
      );

      if (missingField) {
        toast.error("Please complete your shipping address");
        return;
      }

    }
    const normalizedCountry = String(shippingAddress.country || "").trim().toLowerCase();
    if (normalizedCountry !== "india" && normalizedCountry !== "in") {
      toast.error("We currently deliver across India only.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(String(shippingAddress.postalCode).trim())) {
      toast.error("Enter a six-digit Indian PIN code.");
      setIsEditingAddress(true);
      return;
    }
    if (saveAddress) {
      const { phone, address, city, state, postalCode, country } = shippingAddress;
      try { await dispatch(updateUserProfile({ phone, address, city, state, postalCode, country })).unwrap(); }
      catch { toast.error("Could not save the profile address. Your delivery details are still available for this order."); }
    }
    setIsEditingAddress(false);
    setStep(2);
  };

  const handlePlaceOrder = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      setLoading(true);

      if (!cartItems || cartItems.length === 0) {
        toast.error("Your cart is empty");
        return;
      }
      if (!paymentsEnabled) {
        toast.error("Online payment via Razorpay is currently unavailable.");
        return;
      }

      const sanitizedOrderItems = cartItems.map((item) => ({
        qty: Number(item.qty) || 1,
        product: item.product || item._id,
      }));

      const orderData = {
        orderItems: sanitizedOrderItems,
        giftNote,
        shippingAddress: {
          recipientName: [shippingAddress.firstName, shippingAddress.lastName].filter(Boolean).join(" ").trim(),
          state: shippingAddress.state,
          phone: shippingAddress.phone,
          address: shippingAddress.address,
          city: shippingAddress.city,
          postalCode: shippingAddress.postalCode,
          country: shippingAddress.country,
        },
        paymentMethod,
      };

      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([user._id, orderData])));
      const attempt = "checkout:" + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
      const key = sessionStorage.getItem(attempt) || crypto.randomUUID();
      sessionStorage.setItem(attempt, key);
      orderData.idempotencyKey = key;
      if (account.current !== userId) return;
      let order = activeOrderRef.current;
      if (!order) {
        try {
          order = await dispatch(createOrder(orderData)).unwrap();
        } catch (error) {
          if (typeof error === "string" && error.includes("checkout attempt expired or was cancelled")) {
            sessionStorage.removeItem(attempt);
          }
          throw error;
        }
      }
      if (account.current !== userId) return;
      activeOrderRef.current = order;

      sessionStorage.removeItem(attempt);
      clearGiftNote(user?._id);

      try {
        const paymentOutcome = await payOrder(order._id);
        if (account.current !== userId) return;
        dispatch(clearCart());
        if (paymentOutcome?.outcome === "paid") {
          toast.success("Payment confirmed and order placed!");
          navigate(`/order-confirmation?orderId=${order._id}`);
          return;
        }
        if (paymentOutcome?.outcome === "closed") {
          toast.info(paymentOutcome.reason);
        } else if (paymentOutcome?.outcome === "failed") {
          toast.error(paymentOutcome.reason || "Payment failed. You can retry from your order details.");
        } else {
          toast.info("Payment was not completed. You can retry from your order details.");
        }
      } catch (payError) {
        if (account.current !== userId) return;
        dispatch(clearCart());
        toast.error(payError?.response?.data?.message || payError?.message || "Unable to verify payment right now. Retry from your order details.");
      }
      navigate(`/order/${order._id}`);
    } catch (error) {
      const message = typeof error === "string" ? error : (error?.message || error?.data?.message || "Failed to place order");
      toast.error(message);
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
        <div className="bg-white rounded-lg p-6 shadow">
          {/* Progress Steps */}
          <div className="flex justify-between items-center mb-8">
            {[["Address", 1], ["Payment", 2], ["Review", 3]].map(([label, s]) => (
              <div
                key={s}
                className={`flex-1 text-center border-b-2 pb-2 transition-colors ${
                  step >= s ? "border-black text-black font-semibold" : "border-gray-200 text-gray-400"
                }`}
              >
                <span className="hidden sm:inline">{s}. </span>{label}
              </div>
            ))}
          </div>

          {step === 1 && (!hasSavedAddress || isEditingAddress ? (
            <AddressForm
              shippingAddress={shippingAddress}
              onChange={handleChange}
              onSubmit={handleContinueToPayment}
              hasSavedAddress={hasSavedAddress}
              onCancel={() => setIsEditingAddress(false)}
            />
          ) : (
            <SavedAddressView
              shippingAddress={shippingAddress}
              onEdit={() => setIsEditingAddress(true)}
              onContinue={handleContinueToPayment}
            />
          ))}

          {step === 1 && <label className="mt-3 block"><input type="checkbox" checked={saveAddress} onChange={e=>setSaveAddress(e.target.checked)} /> Save delivery address to my profile</label>}

          {step === 2 && (
            <PaymentMethodView
              paymentsEnabled={paymentsEnabled}
              paymentMethod={paymentMethod}
              onMethodChange={setPaymentMethod}
              onBack={() => setStep(1)}
              onContinue={() => setStep(3)}
            />
          )}

          {step === 3 && giftNote && <label className="mb-4 block">Gift note
            <textarea maxLength={500} className="block w-full border p-2" value={giftNote} onChange={e=>{ setGiftNoteState({ owner: activeOwner, text: e.target.value }); writeGiftNote(user?._id, e.target.value); }} /></label>}
          {step === 3 && (
            <ReviewOrderView
              shippingAddress={shippingAddress}
              paymentMethod={paymentMethod}
              creatingOrder={creatingOrder}
              loading={loading}
              cartItems={cartItems}
              onBack={() => setStep(2)}
              onPlaceOrder={handlePlaceOrder}
              onEditStep={setStep}
            />
          )}
        </div>

        {/* Order Summary Panel */}
        <div className="bg-white rounded-lg p-6 shadow sticky top-10 h-fit">
          <h3 className="text-xl font-semibold mb-4">Order Summary</h3>
          {user && pendingGuestItems?.length > 0 && (
            <div role="region" aria-label="Checkout guest cart merge prompt" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-medium">
                You have {pendingGuestItems.reduce((sum, item) => sum + (item.qty || 1), 0)} item(s) added before signing in.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={merging}
                  onClick={() => dispatch(mergeGuestCart()).unwrap().then(() => toast.success("Guest cart merged")).catch((e) => toast.error(e || "Merge failed"))}
                  className="rounded bg-black px-2.5 py-1 font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {merging ? "Merging..." : "Merge into checkout"}
                </button>
                <button
                  type="button"
                  disabled={merging}
                  onClick={() => dispatch(discardGuestCart())}
                  className="rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          <div className="space-y-4 border-b pb-4 mb-4 max-h-[40vh] overflow-y-auto pr-2">
            {cartItems.length === 0 ? (
              <p className="text-gray-400 text-center py-4">Your cart is empty</p>
            ) : (
              cartItems.map((product) => (
                <div key={product.product} className="flex items-center gap-4">
                  <img
                    src={getImageUrl(product.image)}
                    alt={product.name}
                    className="w-20 h-20 object-cover rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm sm:text-base">{product.name}</p>
                    <p className="text-gray-500 text-sm">Qty: {product.qty || 1}</p>
                  </div>
                  <p className="font-medium text-sm sm:text-base">
                    Rs {round2(Number(product.price || 0) * Number(product.qty || 1))}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2 text-sm sm:text-base">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium">Rs {subtotal}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Shipping</span>
              <span className="font-medium">
                {shippingCost === 0 ? <span className="text-green-600">FREE</span> : `Rs ${shippingCost}`}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              {subtotal >= shippingPolicy.freeThreshold
                ? `Free Pan-India shipping applied (orders of ₹${shippingPolicy.freeThreshold} and above).`
                : `Flat ₹${shippingPolicy.fee} Pan-India shipping below ₹${shippingPolicy.freeThreshold}. Add ₹${round2(shippingPolicy.freeThreshold - subtotal)} more for free shipping.`}
            </p>
            <div className="flex justify-between font-bold text-lg border-t pt-4 mt-2">
              <span>Total</span>
              <span>Rs {total}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
