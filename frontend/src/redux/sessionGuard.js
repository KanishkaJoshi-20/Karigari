const accountChanges = new Set([
  "auth/logout", "auth/setGoogleUser", "auth/login/fulfilled",
  "auth/register/fulfilled", "auth/adminLogin/fulfilled",
]);

// A late thunk from a previous session must never repopulate private Redux state.
export const sessionGuard = () => {
  const pending = new Set();
  return next => action => {
    if (!/^(auth|orders|admin|cart|wishlist)\//.test(action.type)) return next(action);
    const { requestId, requestStatus } = action.meta || {};
    if (requestId && requestStatus === "pending") pending.add(requestId);
    if (requestId && ["fulfilled", "rejected"].includes(requestStatus) && !pending.delete(requestId)) {
      return action;
    }
    if (accountChanges.has(action.type)) pending.clear();
    return next(action);
  };
};

export const isAccountChange = action => accountChanges.has(action.type);
