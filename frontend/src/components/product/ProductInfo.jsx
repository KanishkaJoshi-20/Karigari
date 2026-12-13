import { useState } from "react";

export default function ProductInfo({
    product,
    qty = 1,
    setQty,
    existingCartQty = 0,
    handleAddToCart,
    handleBuyNow,
    isButtonDisabled,
}) {
    const defaultPrice = product?.price ?? 0;
    const stock = Math.max(0, Number(product?.countInStock ?? 0));
    const soldOut = !product || stock < 1;
    const remainingToAdd = Math.max(0, stock - existingCartQty);
    const [descOpen, setDescOpen] = useState(true);
    const [returnOpen, setReturnOpen] = useState(true);

    const stockBadge = soldOut
        ? { label: "Out of stock", cls: "bg-red-100 text-red-800 border-red-200" }
        : stock <= 5
        ? { label: `Only ${stock} left in stock`, cls: "bg-amber-100 text-amber-900 border-amber-200" }
        : { label: `In stock (${stock} available)`, cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };

    return (
        <div className="space-y-6 text-slate-900">
            <div>
                <h1 className="text-3xl font-bold leading-tight mb-2 text-slate-900">
                    {product?.name || "Handmade Pastel Pink Crochet Hair Bow"}
                </h1>
                <div className="flex flex-wrap items-center gap-3">
                    {product?.rating > 0 && (
                        <div className="flex items-center bg-green-100 text-green-700 px-2 py-0.5 rounded text-sm font-bold">
                            {product.rating} <span className="material-symbols-outlined text-[16px] ml-1 fill-1" aria-hidden="true">star</span>
                        </div>
                    )}
                    <span className="text-slate-600 text-sm">{product?.numReviews || 0} Reviews</span>
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stockBadge.cls}`}>
                        {stockBadge.label}
                    </span>
                </div>
            </div>

            <div className="space-y-1">
                <div className="flex items-center gap-3">
                    <span className="text-3xl font-extrabold text-slate-900">₹{defaultPrice}</span>
                </div>
                <p className="text-slate-600 text-xs">Inclusive of all taxes</p>
            </div>

            {/* Quantity Selector */}
            {!soldOut && (
                <div className="space-y-1.5">
                    <div className="flex items-center gap-4">
                        <span className="text-sm font-semibold text-slate-800">Quantity</span>
                        <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                            <button
                                type="button"
                                aria-label="Decrease quantity"
                                disabled={qty <= 1 || isButtonDisabled}
                                onClick={() => setQty?.(qty - 1)}
                                className="px-3 py-2 text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-l-lg"
                            >
                                -
                            </button>
                            <span aria-live="polite" className="min-w-[2.5rem] text-center text-sm font-semibold text-slate-900">
                                {qty}
                            </span>
                            <button
                                type="button"
                                aria-label="Increase quantity"
                                disabled={qty >= stock || isButtonDisabled}
                                onClick={() => setQty?.(qty + 1)}
                                className="px-3 py-2 text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-r-lg"
                            >
                                +
                            </button>
                        </div>
                        {existingCartQty > 0 && (
                            <span className="text-xs font-medium text-slate-600">
                                ({existingCartQty} in cart{remainingToAdd === 0 ? " · max reached" : ""})
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4 pt-2">
                <button
                    type="button"
                    disabled={isButtonDisabled || soldOut || remainingToAdd === 0}
                    onClick={handleAddToCart}
                    className="flex-1 h-14 bg-white border-2 border-primary text-primary font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <span className="material-symbols-outlined" aria-hidden="true">shopping_cart</span>
                    {soldOut
                        ? "Out of stock"
                        : remainingToAdd === 0
                        ? "Max in Cart"
                        : isButtonDisabled
                        ? "Adding..."
                        : "Add to Cart"}
                </button>
                <button
                    type="button"
                    disabled={isButtonDisabled || soldOut || remainingToAdd === 0}
                    onClick={handleBuyNow}
                    className={`flex-1 h-14 bg-primary text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed ${isButtonDisabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'}`}
                >
                    <span className="material-symbols-outlined" aria-hidden="true">bolt</span>
                    {soldOut ? "Unavailable" : "Buy Now"}
                </button>
            </div>

            <p className="text-sm text-slate-600">Shipping across India is ₹70 below ₹999 and free from ₹999. Ready-made items dispatch in 2–3 business days and custom pieces in 5–10 business days.</p>

            {/* Accordions */}
            <div className="divide-y divide-slate-200 border-t border-slate-200">
                <div className="py-4">
                    <button
                        type="button"
                        aria-expanded={descOpen}
                        aria-controls="pdp-description-panel"
                        onClick={() => setDescOpen((open) => !open)}
                        className="w-full flex justify-between items-center text-left font-bold text-slate-900 rounded py-1"
                    >
                        <span>Description</span>
                        <span className={`material-symbols-outlined transition-transform ${descOpen ? "rotate-180" : ""}`} aria-hidden="true">expand_more</span>
                    </button>
                    {descOpen && (
                        <div id="pdp-description-panel" className="mt-2 text-sm text-slate-700 leading-relaxed">
                            {product?.description || "Hand-crocheted with premium soft cotton yarn for a gentle touch and secure hold."}
                        </div>
                    )}
                </div>
                <div className="py-4">
                    <button
                        type="button"
                        aria-expanded={returnOpen}
                        aria-controls="pdp-return-panel"
                        onClick={() => setReturnOpen((open) => !open)}
                        className="w-full flex justify-between items-center text-left font-bold text-slate-900 rounded py-1"
                    >
                        <span>Return Policy</span>
                        <span className={`material-symbols-outlined transition-transform ${returnOpen ? "rotate-180" : ""}`} aria-hidden="true">expand_more</span>
                    </button>
                    {returnOpen && (
                        <div id="pdp-return-panel" className="mt-2 text-sm text-slate-700 leading-relaxed">
                            For damaged, defective or incorrect items, send an unboxing video and order reference to <a className="underline" href="https://wa.me/917803963389">WhatsApp support</a> within 48 hours of delivery. Our team handles returns and exchanges directly. Approved refunds take 5–7 business days. <a className="underline" href="/policies">See full policy</a>.
                        </div>
                    )}
                </div>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-6 border-y border-slate-200">
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight text-slate-800">Secure Payments</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined" aria-hidden="true">workspace_premium</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight text-slate-800">Top Quality</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined" aria-hidden="true">home_pin</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight text-slate-800">Made in India</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined" aria-hidden="true">local_shipping</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight text-slate-800">Fast Shipping</span>
                </div>
            </div>
        </div>
    );
}
