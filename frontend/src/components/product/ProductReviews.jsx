export default function ProductReviews({ product }) {
  return <section className="mt-12 space-y-2">
    <h3 className="text-2xl font-bold">Customer reviews</h3>
    <p>{product?.numReviews > 0 ? `${product.rating} / 5 from ${product.numReviews} reviews` : "No reviews yet."}</p>
  </section>;
}
