import api, { isTransientNetworkError } from "../api/axiosConfig";

let checkoutScript;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () => {
        checkoutScript = null;
        script.remove();
        reject(new Error("Unable to load Razorpay checkout. Please retry from your order."));
      };
      document.head.appendChild(script);
    });
  }
  return checkoutScript;
}

export async function reconcileOrderPayment(orderId) {
  try {
    const { data } = await api.post("/payment/reconcile", { orderId });
    return data;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      const { data } = await api.post("/payment/reconcile", { orderId });
      return data;
    }
    throw error;
  }
}

export async function payTestOrder(orderId) {
  let status;
  let options;
  try {
    status = await reconcileOrderPayment(orderId);
    if (status.paid) return { outcome: "paid" };
    ({ data: options } = await api.post("/payment/create-order", { orderId }));
  } catch (error) {
    if (isTransientNetworkError(error)) {
      throw new Error("Network connection interrupted while preparing payment. Your order is saved—retry payment safely from Order Details.");
    }
    throw error;
  }
  await loadCheckout();

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const checkout = new window.Razorpay({
      key: options.key,
      amount: options.amount,
      currency: options.currency,
      order_id: options.order_id,
      name: "Karigari",
      description: options.orderReference ? `Order ${options.orderReference}` : "Karigari Order",
      prefill: options.prefill,
      notes: options.orderReference ? { orderReference: options.orderReference } : undefined,
      retry: { enabled: false },
      modal: {
        ondismiss: () => finish({ outcome: "cancelled" }),
      },
      handler: async (details) => {
        try {
          const { data } = await api.post("/payment/verify-payment", { orderId, ...details });
          finish({ outcome: data.paid ? "paid" : "pending" });
        } catch (error) {
          if (!settled) {
            settled = true;
            reject(error);
          }
        }
      },
    });

    if (typeof checkout.on === "function") {
      checkout.on("payment.failed", async (failure) => {
        const meta = failure?.error?.metadata || {};
        const reason = failure?.error?.description || failure?.error?.reason || "Payment failed. Please try again.";
        if (meta.payment_id) {
          await api.post("/payment/failed", {
            orderId,
            razorpay_order_id: meta.order_id || options.order_id,
            razorpay_payment_id: meta.payment_id,
          }).catch(() => {});
        }
        finish({ outcome: "failed", reason });
      });
    }

    checkout.open();
  });
}
