import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { getImageUrl } from '../../utils/getImageUrl';
import { toggleWishlist } from '../../redux/slices/wishlistSlice';
export default function RelatedProducts({ products }) {
    const dispatch = useDispatch();
    const { wishlistItems } = useSelector((state) => state.wishlist);

    if (!products || products.length === 0) return null;

    return (
        <section className="mt-10 sm:mt-16 space-y-4 sm:space-y-6">
            <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-background-dark">You may also like</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
                {products.map((product) => {
                    const defaultPrice = product.price ?? 0;
                    return (
                        <article key={product._id} className="group relative min-w-0 rounded-lg border border-stone-200/80 bg-white overflow-hidden">
                            <Link to={`/product/${product._id}`} className="block aspect-square overflow-hidden bg-stone-100">
                                <img 
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                                    alt={product.name} 
                                    src={getImageUrl(product.image || product.images?.[0]?.url)} 
                                />
                            </Link>
                                <button 
                                    type="button"
                                    aria-label={wishlistItems?.some(item => item._id === product._id) ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        dispatch(toggleWishlist(product)).unwrap().catch((msg) => toast.error(msg));
                                    }}
                                    className="absolute top-2 right-2 size-10 sm:size-11 grid place-items-center bg-white/95 rounded-full shadow-sm hover:scale-105 transition-transform z-10"
                                >
                                    <Heart aria-hidden="true" size={18} className={wishlistItems?.some(item => item._id === product._id) ? 'fill-primary text-primary' : 'text-stone-500'} />
                                </button>
                            <Link to={`/product/${product._id}`} className="block hover:text-primary">
                            <h4 className="px-2.5 sm:px-3 pt-2.5 font-semibold text-sm leading-snug line-clamp-2 min-h-[calc(2.7em+0.625rem)] text-background-dark">{product.name}</h4>
                            <div className="flex items-center gap-2 px-2.5 sm:px-3 pb-3 mt-1">
                                <span className="font-semibold text-sm text-primary">₹{defaultPrice}</span>
                            </div>
                            </Link>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
