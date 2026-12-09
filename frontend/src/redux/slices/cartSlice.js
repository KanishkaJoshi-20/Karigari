import { readStored } from "../../utils/readStored";
import { createSlice } from "@reduxjs/toolkit";
import { logout } from "./authSlice";

const storedCart = readStored("cartItems", []);
const cartItemsFromStorage = Array.isArray(storedCart) ? storedCart.filter(item => item?.product) : [];

const initialState = {
  cartItems: cartItemsFromStorage,
  loading: false,
  error: null,
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const item = action.payload;
      const existItem = state.cartItems.find((x) => x.product === item.product); // product corresponds to product ID

      if (!Number.isSafeInteger(item.qty) || item.qty < 1 || item.qty > item.countInStock) return;
      if (existItem) {
        state.cartItems = state.cartItems.map((x) =>
          x.product === existItem.product ? item : x
        );
      } else {
        state.cartItems.push(item);
      }

      localStorage.setItem("cartItems", JSON.stringify(state.cartItems));
    },
    removeFromCart: (state, action) => {
      state.cartItems = state.cartItems.filter(
        (x) => x.product !== action.payload
      );
      localStorage.setItem("cartItems", JSON.stringify(state.cartItems));
    },
    clearCart: (state) => {
      state.cartItems = [];
      localStorage.removeItem("cartItems");
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout, (state) => {
      state.cartItems = [];
      localStorage.removeItem("cartItems");
    });
  },
});

export const { addToCart, removeFromCart, clearCart } = cartSlice.actions;

export default cartSlice.reducer;
