import { isAccountChange } from "../sessionGuard";
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance, { getStoredAuthToken, isTransientNetworkError } from "../../api/axiosConfig";

const RETRY_DELAY_MS = 750;

const extractOrderErrorMessage = (error, fallback = "Unable to process order request") => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (isTransientNetworkError(error)) {
    return "Network connection was interrupted while submitting your order. Retrying will safely resume without duplicating your order.";
  }
  return error?.message || fallback;
};

export const createOrder = createAsyncThunk(
  "orders/createOrder",
  async (orderData, { rejectWithValue }) => {
    const token = getStoredAuthToken();
    try {
      const response = await axiosInstance.post("/orders", orderData);
      return response.data;
    } catch (error) {
      // Safe bounded retry only when an idempotency key guarantees replay without duplication.
      if (orderData?.idempotencyKey && isTransientNetworkError(error)) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        if (!token || getStoredAuthToken() !== token) return rejectWithValue("Session changed. Check My Orders before retrying.");
        try {
          const retryResponse = await axiosInstance.post("/orders", orderData);
          return retryResponse.data;
        } catch (retryError) {
          return rejectWithValue(extractOrderErrorMessage(retryError));
        }
      }
      return rejectWithValue(extractOrderErrorMessage(error));
    }
  }
);

export const getOrderDetails = createAsyncThunk(
  "orders/getOrderDetails",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/orders/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(extractOrderErrorMessage(error));
    }
  }
);

export const getMyOrders = createAsyncThunk(
  "orders/getMyOrders",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get("/orders/myorders");
      return response.data;
    } catch (error) {
      return rejectWithValue(extractOrderErrorMessage(error));
    }
  }
);

const initialState = {
  orders: [],
  orderDetails: null,
  loading: false,         // used by createOrder + getOrderDetails
  myOrdersLoading: false, // dedicated flag for getMyOrders — prevents shared-loading bug
  error: null,
};

const orderSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {
    clearOrderError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Create Order
      .addCase(createOrder.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createOrder.fulfilled, (state, action) => {
        state.loading = false;
        state.orders.push(action.payload);
      })
      .addCase(createOrder.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Get Order Details
      .addCase(getOrderDetails.pending, (state) => {
        state.orderDetails = null;
        state.loading = true;
        state.error = null;
      })
      .addCase(getOrderDetails.fulfilled, (state, action) => {
        state.loading = false;
        state.orderDetails = action.payload;
      })
      .addCase(getOrderDetails.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Get My Orders — uses its OWN loading flag
      .addCase(getMyOrders.pending, (state) => {
        state.myOrdersLoading = true;
        state.error = null;
      })
      .addCase(getMyOrders.fulfilled, (state, action) => {
        state.myOrdersLoading = false;
        state.orders = action.payload;
      })
      .addCase(getMyOrders.rejected, (state, action) => {
        state.myOrdersLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearOrderError } = orderSlice.actions;
export default function reduceSession(state, action) {
  return orderSlice.reducer(isAccountChange(action) ? undefined : state, action);
}
