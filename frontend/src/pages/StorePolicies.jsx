import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

export default function StorePolicies() {
  const { hash } = useLocation();
  useEffect(() => { document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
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
      <section id="privacy">
        <h2 className="text-xl font-semibold">Privacy and account information</h2>
        <p>We use your account details to show your saved items and orders. We keep the contact details and address you enter at checkout with that order so we can send your parcel and help with delivery. Razorpay handles online checkout. We store the payment reference and status with your order.</p>
        <p>This browser stores sign-in information and shopping preferences. Sign out on shared devices. <Link to="/contact" className="underline">Contact us</Link> about your information.</p>
      </section>
      <section id="terms">
        <h2 className="text-xl font-semibold">Ordering terms</h2>
        <p>Review your items, total and delivery address before paying. We begin processing online orders after payment is confirmed. If you were charged and your order still shows pending, check the status in My Orders and contact us before trying again.</p>
        <p>For <Link to="/custom-crochet" className="underline">custom pieces</Link>, confirm the design and timing with us before work begins. You can request cancellation before work starts.</p>
      </section>
      <a className="inline-block rounded bg-gray-900 px-5 py-3 text-white" href="https://wa.me/917803963389">Contact support on WhatsApp</a>
    </article>
  );
}
