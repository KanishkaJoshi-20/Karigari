import { Trash } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'sonner';
import { removeFromCart, updateCartItemQuantity } from '../../redux/slices/cartSlice';
import { getImageUrl } from '../../utils/getImageUrl';

const CartContents = () => {
    const dispatch = useDispatch();
    const { cartItems: cartProducts } = useSelector((state) => state.cart);

    const handleRemove = (id) => {
        dispatch(removeFromCart(id));
    };

    const updateQuantity = async (product, newQty) => {
        if (newQty < 1 || newQty > product.countInStock) return;
        try {
            await dispatch(updateCartItemQuantity({ ...product, qty: newQty })).unwrap();
        } catch (err) {
            toast.error(typeof err === "string" ? err : "Could not update quantity");
        }
    };

    return (
        <div>
            {cartProducts.length === 0 ? (
                <p className="p-4 text-gray-400">Your cart is empty.</p>
            ) : (
                cartProducts.map((product) => (
                    <div
                        key={product.product}
                        className="flex items-start justify-between py-4 border-b"
                    >
                        <div className="flex items-start">
                            <img
                                src={getImageUrl(product.image)}
                                alt={product.name}
                                className="h-24 w-20 object-cover mr-4 rounded"
                            />
                            <div className="flex flex-col">
                                <h3 className="font-medium">{product.name}</h3>
                                <p className="text-sm text-gray-500">
                                    ₹{product.price}
                                </p>
                                <div className="flex items-center mt-2">
                                    <button
                                        type="button"
                                        aria-label={`Decrease quantity of ${product.name}`}
                                        disabled={(product.qty || 1) <= 1}
                                        onClick={() => updateQuantity(product, (product.qty || 1) - 1)}
                                        className="border rounded px-2 py-1 text-xl font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        -
                                    </button>
                                    <span className="mx-4">{product.qty || 1}</span>
                                    <button
                                        type="button"
                                        aria-label={`Increase quantity of ${product.name}`}
                                        disabled={(product.qty || 1) >= (product.countInStock ?? 0)}
                                        onClick={() => updateQuantity(product, (product.qty || 1) + 1)}
                                        className="border rounded px-2 py-1 text-xl font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="font-medium">₹{(product.price * (product.qty || 1)).toLocaleString()}</p>
                            <button
                                type="button"
                                aria-label={`Remove ${product.name} from cart`}
                                onClick={() => handleRemove(product.product)}
                            >
                                <Trash className="h-5 w-5 mt-2 text-red-600 hover:text-red-800" />
                            </button>
                        </div>
                    </div>
                ))
            )}
        </div>
    );
};

export default CartContents;