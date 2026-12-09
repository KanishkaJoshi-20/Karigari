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

    // Dynamic similar products: same category, excluding current product
    const similarProducts = product
      ? allProducts
          .filter((p) => p._id !== product._id && p.category === product.category)
          .slice(0, 4)
      : [];

    const [selection, setSelection] = useState(null);
    const mainImage = selection?.id === id ? selection.image : "";
    const setMainImage = (image) => setSelection({ id, image });
    const [isButtonDisabled, setIsButtonDisabled] = useState(false);

    useEffect(() => {
        if (id) {
            dispatch(fetchProductDetails(id));
        }
    }, [dispatch, id]);
    useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);

    const navigate = useNavigate();

    const handleAddToCart = () => {
        if (!product) return;

        dispatch(addToCart({
            product: product._id,
            name: product.name,
            image: product.image,
            price: product.price,
            qty: 1, // Defaulting to 1 to match the static screenshot design perfectly
            countInStock: product.countInStock ?? 0
        }));

        setIsButtonDisabled(true);
        setTimeout(() => {
            toast.success('Product Added To Cart', {
                duration: 1000,
            });
            setIsButtonDisabled(false);
        }, 500);
    }

    const handleBuyNow = () => {
        handleAddToCart();
        setTimeout(() => {
            navigate('/checkout');
        }, 500);
    }

    if (loading) return <div className="p-6 max-w-7xl mx-auto text-center font-bold text-primary">Loading...</div>;
    if (error) return <div className="p-6 max-w-7xl mx-auto text-center text-red-500">{error}</div>;

    if (!product || product._id !== id) return <p className="p-6">Loading product details...</p>;
    const safeProduct = product;

    return (
        <React.Fragment>
            <main className="max-w-7xl mx-auto px-4 py-4 pb-24 text-slate-900 dark:text-slate-100 font-display">
                {/* Breadcrumbs */}
                <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-6 overflow-x-auto no-scrollbar whitespace-nowrap">
                    <Link className="hover:text-primary" to="/">Home</Link>
                    <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                    <span className="hover:text-primary cursor-pointer">{safeProduct.category || "Products"}</span>
                    <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                    <span className="text-slate-900 dark:text-slate-100">{safeProduct.name}</span>
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <ProductGallery 
                        product={safeProduct} 
                        mainImage={mainImage} 
                        setMainImage={setMainImage} 
                    />
                    
                    <div className="flex flex-col gap-6">
                        <ProductInfo 
                            product={safeProduct} 
                            handleAddToCart={handleAddToCart}
                            handleBuyNow={handleBuyNow}
                            isButtonDisabled={isButtonDisabled}
                        />
                    </div>
                </div>

                <ProductReviews product={safeProduct} />
                
                <RelatedProducts products={similarProducts} />
            </main>

            {/* Bottom Navigation (Mobile) */}
            <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-white dark:bg-background-dark border-t border-slate-100 dark:border-slate-800 flex justify-around p-3">
                <a className="flex flex-col items-center gap-1 text-primary" href="/">
                    <span className="material-symbols-outlined">home</span>
                    <span className="text-[10px] font-bold">Home</span>
                </a>
                <a className="flex flex-col items-center gap-1 text-slate-400" href="/collections/all">
                    <span className="material-symbols-outlined">category</span>
                    <span className="text-[10px] font-bold">Categories</span>
                </a>
                <a className="flex flex-col items-center gap-1 text-slate-400" href="/wishlist">
                    <span className="material-symbols-outlined">favorite</span>
                    <span className="text-[10px] font-bold">Wishlist</span>
                </a>
                <a className="flex flex-col items-center gap-1 text-slate-400" href="/profile">
                    <span className="material-symbols-outlined">person</span>
                    <span className="text-[10px] font-bold">Profile</span>
                </a>
            </div>

        </React.Fragment>
    );
}

export default ProductDetails;
