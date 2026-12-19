import { X } from 'lucide-react';
import React from 'react'
import CartContents from '../Cart/CartContents';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { discardGuestCart, mergeGuestCart } from '../../redux/slices/cartSlice';
import { AnimatePresence, motion as Motion } from 'framer-motion';

const CartDrawer = ({ drawerOpen, toggleCartDrawer }) => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { user } = useSelector((state) => state.auth);
    const { pendingGuestItems, merging } = useSelector((state) => state.cart);
    const pendingCount = (pendingGuestItems || []).reduce((sum, item) => sum + (item.qty || 1), 0);

    const handleMergeGuest = async () => {
        try {
            await dispatch(mergeGuestCart()).unwrap();
            toast.success("Guest cart items added to your account.");
        } catch (err) {
            toast.error(err || "Unable to merge guest cart items.");
        }
    };

    const handleDiscardGuest = () => {
        dispatch(discardGuestCart());
        toast.info("Guest cart items discarded.");
    };

    const handlecheckout = () => {
        toggleCartDrawer();
        navigate('/checkout');
    }

    return (
        <AnimatePresence>
            {drawerOpen && (
                <>
                    {/* Frosted Glass Backdrop */}
                    <Motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={toggleCartDrawer}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
                    />

                    {/* Drawer Body */}
                    <Motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Your Cart"
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={{ type: "tween", duration: 0.3 }}
                        className="fixed top-0 right-0 w-[85%] sm:w-1/2 md:w-[32rem] h-full bg-white shadow-2xl flex flex-col z-50"
                    >
                        {/* close button */}
                        <div className='flex justify-end p-4 border-b border-gray-100'>
                            <button type="button" aria-label="Close cart" onClick={toggleCartDrawer} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                                <X className='h-5 w-5 text-gray-600' />
                            </button>
                        </div>

                        {/* cART CONTENT */}
                        <div className="grow p-6 overflow-y-auto">
                            <h2 className="text-2xl font-medium tracking-tight mb-6">Your Cart</h2>
                            {user && pendingCount > 0 && (
                                <div role="region" aria-label="Guest cart merge prompt" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                                    <p className="font-medium">
                                        You have {pendingCount} item{pendingCount > 1 ? "s" : ""} from browsing before sign-in.
                                    </p>
                                    <div className="mt-2 flex gap-2">
                                        <button
                                            type="button"
                                            disabled={merging}
                                            onClick={handleMergeGuest}
                                            className="rounded bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                                        >
                                            {merging ? "Merging..." : "Merge into cart"}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={merging}
                                            onClick={handleDiscardGuest}
                                            className="rounded border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                                        >
                                            Discard
                                        </button>
                                    </div>
                                </div>
                            )}
                            <CartContents />
                        </div>

                        {/* Checkout button fix at bottom */}
                        <div className='p-6 bg-white sticky bottom-0 border-t border-gray-100'>
                            <button onClick={handlecheckout} className='w-full bg-primary text-white py-4 rounded-lg font-medium hover:bg-opacity-90 transition-all shadow-lg shadow-primary/20'>
                                Checkout
                            </button>
                            <p className='text-xs tracking-wide text-gray-500 mt-4 text-center'>
                                Shipping, taxes, and discount codes calculated at checkout.
                            </p>
                        </div>
                    </Motion.div>
                </>
            )}
        </AnimatePresence>
    )
}

export default CartDrawer