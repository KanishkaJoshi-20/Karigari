

export default function ProductInfo({ product, handleAddToCart, handleBuyNow, isButtonDisabled }) {
    const defaultPrice = product?.price ?? 0;
    const soldOut = !product || product.countInStock < 1;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold leading-tight mb-2">{product?.name || "Handmade Pastel Pink Crochet Hair Bow"}</h2>
                <div className="flex items-center gap-3">
                    {product?.rating > 0 && (
                        <div className="flex items-center bg-green-100 text-green-700 px-2 py-0.5 rounded text-sm font-bold">
                            {product.rating} <span className="material-symbols-outlined text-[16px] ml-1 fill-1">star</span>
                        </div>
                    )}
                    <span className="text-slate-500 text-sm">{product?.numReviews || 0} Reviews</span>
                </div>
            </div>
            
            <div className="space-y-1">
                <div className="flex items-center gap-3">
                    <span className="text-3xl font-extrabold">₹{defaultPrice}</span>
                </div>
                <p className="text-slate-500 text-xs">Inclusive of all taxes</p>
            </div>
            
            {/* Action Buttons */}
            <div className="flex gap-4 pt-4">
                <button 
                    disabled={isButtonDisabled || soldOut}
                    onClick={handleAddToCart}
                    className="flex-1 h-14 bg-white border-2 border-primary text-primary font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-primary/5 transition-colors"
                >
                    <span className="material-symbols-outlined">shopping_cart</span>
                    {soldOut ? "Out of stock" : isButtonDisabled ? "Adding..." : "Add to Cart"}
                </button>
                <button 
                    disabled={isButtonDisabled || soldOut}
                    onClick={handleBuyNow}
                    className={`flex-1 h-14 bg-primary text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-opacity ${isButtonDisabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'}`}
                >
                    <span className="material-symbols-outlined">bolt</span>
                    Buy Now
                </button>
            </div>

            <p className="text-sm text-slate-600">Shipping charges are shown at checkout.</p>

            {/* Accordions */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                <div className="py-4">
                    <button className="w-full flex justify-between items-center text-left font-bold">
                        Description
                        <span className="material-symbols-outlined">expand_more</span>
                    </button>
                    <div className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {product?.description || "Hand-crocheted with premium soft cotton yarn for a gentle touch and secure hold."}
                    </div>
                </div>
                <div className="py-4">
                    <button className="w-full flex justify-between items-center text-left font-bold">
                        Return Policy
                        <span className="material-symbols-outlined">expand_more</span>
                    </button>
                    <div className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        For a question about a return, contact the shop with your order reference.
                    </div>
                </div>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-6 border-y border-slate-100 dark:border-slate-800">
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined">lock</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">Secure Payments</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined">workspace_premium</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">Top Quality</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined">home_pin</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">Made in India</span>
                </div>
                <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                        <span className="material-symbols-outlined">local_shipping</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">Fast Shipping</span>
                </div>
            </div>
        </div>
    );
}
