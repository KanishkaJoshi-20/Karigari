import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axiosInstance from "../../api/axiosConfig";
import { readStored } from "../../utils/readStored";
import {
  clearGuestCartStorage,
  purgeLegacySharedStorage,
  readGuestCart,
  writeGuestCart,
} from "../../utils/userScopedStorage";
import {
  adminLogin,
  getUserProfile,
  loginUser,
  logout,
  registerUser,
  setGoogleUser,
} from "./authSlice";

function normalizeServerCartItem(doc) {
  if (!doc?.product) return null;
  const prod = typeof doc.product === "object" ? doc.product : { _id: doc.product };
  return {
    cartItemId: doc._id,
    product: prod._id,
    name: prod.name,
    image: prod.image || prod.images?.[0]?.url || "",
    price: prod.price ?? 0,
    qty: doc.quantity ?? 1,
    countInStock: prod.countInStock ?? 0,
  };
}

function upsertItem(list, item) {
  const exist = list.find((x) => x.product === item.product);
  if (exist) {
    return list.map((x) => (x.product === exist.product ? item : x));
  }
  return [...list, item];
}

export const fetchUserCart = createAsyncThunk(
  "cart/fetchUserCart",
  async (_, { getState, rejectWithValue }) => {
    const startSyncVersion = getState().cart.syncVersion;
    try {
      const { data } = await axiosInstance.get("/cart");
      return {
        startSyncVersion,
        items: (Array.isArray(data) ? data : []).map(normalizeServerCartItem).filter(Boolean),
      };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const addToCart = createAsyncThunk(
  "cart/addToCart",
  async (item, { getState, rejectWithValue }) => {
    const qty = Number(item?.qty ?? 1);
    const stock = Number(item?.countInStock ?? 0);
    if (!item?.product || !Number.isSafeInteger(qty) || qty < 1 || stock < 1) {
      return rejectWithValue("This product is out of stock");
    }
    const { auth, cart } = getState();
    const existingQty = cart.cartItems.find((x) => x.product === item.product)?.qty || 0;
    if (existingQty + qty > stock) {
      return rejectWithValue(
        existingQty > 0
          ? `Only ${stock} in stock (${existingQty} already in your cart)`
          : `Only ${stock} available in stock`
      );
    }
    if (!auth.user?._id) {
      return { mode: "guest", item: { ...item, qty: existingQty + qty } };
    }
    try {
      const { data } = await axiosInstance.post("/cart", {
        productId: item.product,
        quantity: qty,
      });
      return { mode: "server", item: normalizeServerCartItem(data) };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const updateCartItemQuantity = createAsyncThunk(
  "cart/updateQuantity",
  async (item, { getState, rejectWithValue }) => {
    const qty = Number(item?.qty);
    const stock = Number(item?.countInStock ?? 0);
    if (!item?.product || !Number.isSafeInteger(qty) || qty < 1 || qty > stock) {
      return rejectWithValue("Requested quantity exceeds available stock");
    }
    const { user } = getState().auth;
    if (!user?._id) {
      return { mode: "guest", item: { ...item, qty } };
    }
    try {
      const { data } = await axiosInstance.put("/cart", {
        productId: item.product,
        quantity: qty,
      });
      return { mode: "server", item: normalizeServerCartItem(data) };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const removeFromCart = createAsyncThunk(
  "cart/removeFromCart",
  async (productId, { getState, rejectWithValue }) => {
    const { user } = getState().auth;
    if (!user?._id) {
      return { mode: "guest", productId };
    }
    try {
      await axiosInstance.delete(`/cart/product/${productId}`);
      return { mode: "server", productId };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const clearCart = createAsyncThunk(
  "cart/clearCart",
  async (_, { getState, rejectWithValue }) => {
    const { user } = getState().auth;
    if (!user?._id) {
      return { mode: "guest" };
    }
    try {
      await axiosInstance.delete("/cart");
      return { mode: "server" };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const mergeGuestCart = createAsyncThunk(
  "cart/mergeGuestCart",
  async (_, { getState, rejectWithValue }) => {
    const { user } = getState().auth;
    if (!user?._id) return rejectWithValue("Authentication required");
    const guestItems = readGuestCart();
    if (guestItems.length === 0) {
      clearGuestCartStorage();
      return null;
    }
    try {
      const { data } = await axiosInstance.post("/cart/merge", {
        items: guestItems.map((i) => ({ productId: i.product, qty: i.qty || 1 })),
      });
      clearGuestCartStorage();
      return (Array.isArray(data) ? data : []).map(normalizeServerCartItem).filter(Boolean);
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

purgeLegacySharedStorage();
const storedAccount = readStored("userInfo", null);
const initialUser = storedAccount?.user || storedAccount;
const initialGuestCart = readGuestCart();

const initialState = {
  cartItems: initialUser?._id ? [] : initialGuestCart,
  pendingGuestItems: initialUser?._id ? initialGuestCart : [],
  syncVersion: 0,
  loading: false,
  merging: false,
  error: null,
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    discardGuestCart: (state) => {
      clearGuestCartStorage();
      state.pendingGuestItems = [];
    },
  },
  extraReducers: (builder) => {
    const handleAuthSwitch = (state) => {
      purgeLegacySharedStorage();
      state.cartItems = [];
      state.pendingGuestItems = readGuestCart();
      state.loading = false;
      state.merging = false;
      state.syncVersion += 1;
      state.error = null;
    };

    builder
      .addCase(logout, (state) => {
        clearGuestCartStorage();
        state.cartItems = [];
        state.pendingGuestItems = [];
        state.syncVersion += 1;
        state.loading = false;
        state.merging = false;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, handleAuthSwitch)
      .addCase(loginUser.fulfilled, handleAuthSwitch)
      .addCase(adminLogin.fulfilled, handleAuthSwitch)
      .addCase(setGoogleUser, handleAuthSwitch)
      .addCase(getUserProfile.rejected, (state, action) => {
        if (
          typeof action.payload === "string" &&
          (action.payload.includes("Not authorized") || action.payload.includes("token failed"))
        ) {
          clearGuestCartStorage();
          state.cartItems = [];
          state.pendingGuestItems = [];
        }
      })
      .addCase(fetchUserCart.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserCart.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload?.startSyncVersion === state.syncVersion && !state.merging) {
          state.cartItems = action.payload.items;
        }
      })
      .addCase(fetchUserCart.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        const { mode, item } = action.payload || {};
        if (!item) return;
        state.syncVersion += 1;
        state.cartItems = upsertItem(state.cartItems, item);
        state.error = null;
        if (mode === "guest") {
          writeGuestCart(state.cartItems);
        }
      })
      .addCase(addToCart.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(updateCartItemQuantity.fulfilled, (state, action) => {
        const { mode, item } = action.payload || {};
        if (!item) return;
        state.syncVersion += 1;
        state.cartItems = upsertItem(state.cartItems, item);
        state.error = null;
        if (mode === "guest") {
          writeGuestCart(state.cartItems);
        }
      })
      .addCase(updateCartItemQuantity.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(removeFromCart.fulfilled, (state, action) => {
        const { mode, productId } = action.payload || {};
        state.syncVersion += 1;
        state.cartItems = state.cartItems.filter((x) => x.product !== productId);
        if (mode === "guest") {
          writeGuestCart(state.cartItems);
        }
      })
      .addCase(clearCart.fulfilled, (state, action) => {
        state.syncVersion += 1;
        state.cartItems = [];
        if (action.payload?.mode === "guest") {
          clearGuestCartStorage();
        }
      })
      .addCase(mergeGuestCart.pending, (state) => {
        state.merging = true;
        state.syncVersion += 1;
        state.error = null;
      })
      .addCase(mergeGuestCart.fulfilled, (state, action) => {
        state.merging = false;
        state.pendingGuestItems = [];
        if (Array.isArray(action.payload)) {
          state.cartItems = action.payload;
        }
      })
      .addCase(mergeGuestCart.rejected, (state, action) => {
        state.merging = false;
        state.error = action.payload;
      });
  },
});

export const { discardGuestCart } = cartSlice.actions;

export default cartSlice.reducer;
