import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance, { getStoredAuthToken } from '../../api/axiosConfig';

const WISHLIST_AUTH_REQUIRED = "Please sign in to save items to your wishlist.";

const toggleItemInList = (items, product) => {
    const exists = items.some((x) => x._id === product._id);
    if (exists) {
        return items.filter((x) => x._id !== product._id);
    }
    return [...items, product];
};

export const fetchWishlist = createAsyncThunk(
    "wishlist/fetchWishlist",
    async (_, { rejectWithValue }) => {
        try {
            const { data } = await axiosInstance.get("/wishlist");
            if (!getStoredAuthToken()) return [];
            return data;
        } catch (err) {
            return rejectWithValue(err.response?.data?.message || err.message);
        }
    },
    {
        condition: (_, { getState }) => Boolean(getState()?.auth?.user?._id && getStoredAuthToken()),
    }
);

// Named toggleWishlist to avoid updating component imports!
export const toggleWishlist = createAsyncThunk(
    "wishlist/toggleWishlist",
    async (product, { getState, rejectWithValue }) => {
        try {
            if (!getStoredAuthToken()) {
                return rejectWithValue(WISHLIST_AUTH_REQUIRED);
            }
            const state = getState();

            // State was already flipped optimistically in toggleWishlist.pending; reverse-check current list.
            const isNowWishlisted = state.wishlist.wishlistItems.some((x) => x._id === product._id);

            if (isNowWishlisted) {
                await axiosInstance.post("/wishlist", { productId: product._id });
                return { action: 'added', product };
            }
            await axiosInstance.delete(`/wishlist/${product._id}`);
            return { action: 'removed', product };
        } catch (err) {
            return rejectWithValue(err.response?.data?.message || err.message);
        }
    }
);

const initialState = {
    // Let the initial be empty. App.jsx or Navbar should call fetchWishlist on load
    wishlistItems: [],
    loading: false,
    error: null
};

const wishlistSlice = createSlice({
    name: 'wishlist',
    initialState,
    reducers: {
        clearWishlist: (state) => {
            state.wishlistItems = [];
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase("auth/logout", () => initialState)
            .addCase("auth/setGoogleUser", () => initialState)
            .addCase("auth/register/fulfilled", () => initialState)
            .addCase("auth/login/fulfilled", () => initialState)
            .addCase("auth/adminLogin/fulfilled", () => initialState)
            .addCase("auth/getProfile/rejected", () => {
                if (!getStoredAuthToken()) {
                    return initialState;
                }
            })
            .addCase(fetchWishlist.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchWishlist.fulfilled, (state, action) => {
                state.loading = false;
                if (!getStoredAuthToken()) {
                    state.wishlistItems = [];
                    return;
                }
                // The API returns [{ _id, user, product: {...} }]
                // We flatten it back to just [Product] so existing UI code works perfectly without rewrites.
                state.wishlistItems = action.payload.map(item => item.product).filter(Boolean);
            })
            .addCase(fetchWishlist.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // OPTIMISTIC UPDATES: Update UI immediately only for authenticated sessions!
            .addCase(toggleWishlist.pending, (state, action) => {
                if (!getStoredAuthToken()) return;
                state.wishlistItems = toggleItemInList(state.wishlistItems, action.meta.arg);
            })
            .addCase(toggleWishlist.rejected, (state, action) => {
                state.error = action.payload;
                if (action.payload !== WISHLIST_AUTH_REQUIRED && action.meta?.arg && getStoredAuthToken()) {
                    state.wishlistItems = toggleItemInList(state.wishlistItems, action.meta.arg);
                }
            });
    }
});

export const { clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
