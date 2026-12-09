import api from "../api/axiosConfig";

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
        reject(new Error("Unable to load test checkout. Please retry from your order."));
      };
      document.head.appendChild(script);
    });
  }
  return checkoutScript;
}
export async function payTestOrder(orderId) {
  const { data: status } = await api.post("/payment/reconcile", { orderId });
  if (status.paid) return true;
  const { data: options } = await api.post("/payment/create-order", { orderId });
  await loadCheckout();
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      ...options, name: "Karigari · Test checkout",
      modal: { ondismiss: () => resolve(false) },
      handler: async (details) => {
        try {
          const { data } = await api.post("/payment/verify-payment", { orderId, ...details });
          resolve(data.paid);
        } catch (error) { reject(error); }
      }
    });
    checkout.open();
  });
}
