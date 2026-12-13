import { Link } from "react-router-dom";

export default function StorePolicies() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-5 py-12 leading-7 text-gray-800">
      <h1 className="text-3xl font-semibold">Shipping, cancellations and refunds</h1>
      <section>
        <h2 className="text-xl font-semibold">Shipping and payment</h2>
        <p>We deliver across India, including Indore. Shipping costs ₹70 for orders below ₹999 and is free from ₹999. We accept online payment through Razorpay only. Cash on delivery is unavailable.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">When will my order ship?</h2>
        <p>Ready-made pieces ship in 2–3 business days. Custom and made-to-order pieces ship in 5–10 business days, depending on the design. Delivery time after dispatch varies by destination.</p>
        <Link className="underline" to="/my-orders">Track your order</Link>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Request a cancellation</h2>
        <p>Contact support as soon as possible within the 12–24 hour cancellation window after ordering. Include your order number. Cancellation depends on whether the order has shipped or work has started on a custom piece.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Damaged, defective or incorrect items</h2>
        <p>Record an unboxing video and contact support within 48 hours of delivery with the video and order number. Our team handles return and exchange requests directly for these issues.</p>
        <p>We process approved refunds within 5–7 business days. These policies do not limit your rights under applicable consumer law.</p>
      </section>
      <a className="inline-block rounded bg-gray-900 px-5 py-3 text-white" href="https://wa.me/917803963389">Contact support on WhatsApp</a>
    </article>
  );
}
