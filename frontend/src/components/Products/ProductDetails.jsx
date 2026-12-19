import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchProductDetails, fetchProducts } from '../../redux/slices/productSlice';
import { addToCart } from '../../redux/slices/cartSlice';

import ProductGallery from '../product/ProductGallery';
import ProductInfo from '../product/ProductInfo';
import ProductReviews from '../product/ProductReviews';
import RelatedProducts from '../product/RelatedProducts';

function ProductDetails() {
    const { id } = useParams();
    const dispatch = useDispatch();

    const { productDetails: product, products: allProducts, loading, error } = useSelector((state) => state.products);
    const { cartItems } = useSelector((state) => state.cart);

    // Dynamic similar products: same category, excluding current product
    const similarProducts = product
      ? allProducts
          .filter((p) => p._id !== product._id && p.category === product.category)
          .slice(0, 4)
      : [];

    const [selection, setSelection] = useState(null);
    const mainImage = selection?.id === id ? selection.image : "";
    const setMainImage = (image) => setSelection({ id, image });
    const [qtySelection, setQtySelection] = useState({ id: null, qty: 1 });
    const [isButtonDisabled, setIsButtonDisabled] = useState(false);

    useEffect(() => {
        if (id) {
            dispatch(fetchProductDetails(id));
        }
    }, [dispatch, id]);
    useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);

    const navigate = useNavigate();

    const maxStock = Math.max(0, Number(product?.countInStock ?? 0));
    const rawQty = qtySelection.id === id ? qtySelection.qty : 1;
    const selectedQty = maxStock > 0 ? Math.min(Math.max(1, rawQty), maxStock) : 1;
    const setSelectedQty = (nextQty) => {
        const clamped = maxStock > 0 ? Math.min(Math.max(1, nextQty), maxStock) : 1;
        setQtySelection({ id, qty: clamped });
    };

    const existingCartQty = product
      ? cartItems.find((item) => item.product === product._id)?.qty || 0
      : 0;

    const handleAddToCart = async () => {
        if (!product) return false;
        setIsButtonDisabled(true);
        try {
            await dispatch(addToCart({
                product: product._id,
                name: product.name,
                image: product.image,
                price: product.price,
                qty: selectedQty,
                countInStock: product.countInStock ?? 0
            })).unwrap();
            toast.success('Product Added To Cart', {
                duration: 1000,
            });
            return true;
        } catch (err) {
            toast.error(typeof err === "string" ? err : "Could not add product to cart");
            return false;
        } finally {
            setIsButtonDisabled(false);
        }
    };

    const handleBuyNow = async () => {
        const added = await handleAddToCart();
        if (added) {
            navigate('/checkout');
        }
    };

    if (loading) return <div className="p-6 max-w-7xl mx-auto text-center font-bold text-primary">Loading...</div>;
    if (error) return <div className="p-6 max-w-7xl mx-auto text-center text-red-500">{error}</div>;

    if (!product || product._id !== id) return <p className="p-6">Loading product details...</p>;
    const safeProduct = product;

    return (
        <React.Fragment>
            <div className="max-w-7xl mx-auto px-4 py-4 pb-24 text-slate-900 font-display">
                {/* Breadcrumbs */}
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-600 mb-6 overflow-x-auto no-scrollbar whitespace-nowrap">
                    <Link className="hover:text-primary" to="/">Home</Link>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">chevron_right</span>
                    <Link className="hover:text-primary" to={`/collections/${encodeURIComponent((safeProduct.category || "all").toLowerCase())}`}>{safeProduct.category || "Products"}</Link>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">chevron_right</span>
                    <span className="text-slate-900 font-semibold" aria-current="page">{safeProduct.name}</span>
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <ProductGallery 
                        product={safeProduct} 
                        mainImage={mainImage} 
                        setMainImage={setMainImage} 
                    />
                    
                    <div className="flex flex-col gap-6">
                        <ProductInfo 
                            key={safeProduct._id}
                            product={safeProduct}
                            qty={selectedQty}
                            setQty={setSelectedQty}
                            existingCartQty={existingCartQty}
                            handleAddToCart={handleAddToCart}
                            handleBuyNow={handleBuyNow}
                            isButtonDisabled={isButtonDisabled}
                        />
                    </div>
                </div>

                <ProductReviews product={safeProduct} />
                
                <RelatedProducts products={similarProducts} />
            </div>

            {/* Bottom Navigation (Mobile) */}
            <nav aria-label="Mobile quick navigation" className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-white border-t border-slate-200 flex justify-around p-3">
                <Link className="flex flex-col items-center gap-1 text-primary" to="/">
                    <span className="material-symbols-outlined" aria-hidden="true">home</span>
                    <span className="text-[10px] font-bold">Home</span>
                </Link>
                <Link className="flex flex-col items-center gap-1 text-slate-600 hover:text-slate-900" to="/collections/all">
                    <span className="material-symbols-outlined" aria-hidden="true">category</span>
                    <span className="text-[10px] font-bold">Categories</span>
                </Link>
                <Link className="flex flex-col items-center gap-1 text-slate-600 hover:text-slate-900" to="/wishlist">
                    <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
                    <span className="text-[10px] font-bold">Wishlist</span>
                </Link>
                <Link className="flex flex-col items-center gap-1 text-slate-600 hover:text-slate-900" to="/profile">
                    <span className="material-symbols-outlined" aria-hidden="true">person</span>
                    <span className="text-[10px] font-bold">Profile</span>
                </Link>
            </nav>

        </React.Fragment>
    );
}

export default ProductDetails;
