import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

// API Base URL - always prefer explicit env or fall back to production API
export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string) ||
  "https://monkfish-app-korrv.ondigitalocean.app";

// Create axios instance
export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Skip for auth-related endpoints
    if (config.url?.includes("/auth/")) {
      return config;
    }

    const token = localStorage.getItem("auth_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error: unknown) => Promise.reject(error),
);

// Response interceptor for error handling
api.interceptors.response.use(
  <T>(response: T) => response,
  (error: AxiosError) => {
    // Handle network errors
    if (!error.response) {
      return Promise.reject(
        new Error("Network error. Please check your connection and try again."),
      );
    }

    // Handle authentication errors
    if (error.response.status === 401) {
      // Clear auth data and redirect to login
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      window.location.href = "/login";
      return Promise.reject(new Error("Session expired. Please login again."));
    }

    // Handle forbidden errors — surface the server's specific reason when it
    // sends one (e.g. the admin portal refusing a non-staff phone number).
    if (error.response.status === 403) {
      const data = error.response.data as
        | { details?: string; error?: string }
        | undefined;
      return Promise.reject(
        new Error(
          data?.details ||
            data?.error ||
            "You do not have permission to perform this action.",
        ),
      );
    }

    // Handle server errors
    if (error.response.status >= 500) {
      return Promise.reject(new Error("Server error. Please try again later."));
    }

    return Promise.reject(error);
  },
);

/**
 * Extract the clearest human-readable message from a failed API call.
 * The backend returns errors as { error, details } (sometimes { message }),
 * so prefer `details` (most specific), then `error`, then `message`, then the
 * thrown Error's message, and finally the caller's fallback. Use this in every
 * mutation's onError so real reasons ("Phone number already exists…") surface
 * in a toast instead of a generic failure.
 */
export const getApiErrorMessage = (error: any, fallback = "Something went wrong"): string => {
  const data = error?.response?.data;
  return (
    data?.details ||
    data?.error ||
    data?.message ||
    (typeof error?.message === "string" ? error.message : "") ||
    fallback
  );
};

// Helper function to get auth header
export const getAuthHeader = () => {
  const token = localStorage.getItem("auth_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Auth API
export const authApi = {
  // Admin login
  adminLogin: (credentials: { phone: string; password: string }) =>
    api.post("/auth/login", {
      phone: credentials.phone,
      password: credentials.password,
      role: "ADMIN",
    }),

  // Vendor login
  vendorLogin: (credentials: { phone: string; password: string }) =>
    api.post("/auth/vendor-login", credentials),

  // Generic login (auto-detect role)
  login: (credentials: { phone: string; password: string }) =>
    api.post("/auth/login", credentials),

  register: (data: { email: string; password: string; fullName: string }) =>
    api.post("/auth/register", data),

  logout: () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
    localStorage.removeItem("vendor");
  },

  getCurrentUser: () => api.get("/api/auth/me"),

  getVendorProfile: () => api.get("/api/vendor/profile"),
};

// Admin API
export const adminApi = {
  // Dashboard
  getDashboardStats: () => api.get("/api/admin/dashboard/stats"),

  // Users
  getUsers: (params?: Record<string, unknown>) =>
    api.get("/api/admin/users", { params }),
  getUserById: (id: string) => api.get(`/api/admin/users/${id}`),
  updateUser: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/api/admin/users/${id}`),

  // Vendors
  getVendors: (params?: Record<string, unknown>) =>
    api.get("/api/admin/vendors", { params }),
  getVendorById: (id: string) => api.get(`/api/admin/vendors/${id}`),
  createVendor: (data: Record<string, unknown>) =>
    api.post("/api/admin/vendors", data),
  approveVendor: (id: string) => api.patch(`/api/admin/vendors/${id}/approve`),
  rejectVendor: (id: string, reason: string) =>
    api.patch(`/api/admin/vendors/${id}/reject`, { reason }),
  updateVendor: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/vendors/${id}`, data),
  deleteVendor: (id: string) => api.delete(`/api/admin/vendors/${id}`),
  // Toggle whether a vendor can have up to 3 staff users (multi-user mode)
  setVendorMultiUser: (id: string, enabled: boolean) =>
    api.patch(`/api/admin/vendors/${id}/multi-user`, { enabled }),
  // Toggle whether a vendor is paid automatically via Wave right after each
  // order's payment succeeds, instead of the manual settlement queue
  setVendorAutoPayout: (id: string, enabled: boolean) =>
    api.patch(`/api/admin/vendors/${id}/auto-payout`, { enabled }),
  // Toggle whether a vendor absorbs TeranGO's service fee (customer pays the
  // bare item price; the fee comes out of the vendor's share) instead of it
  // being added on top of the customer's total.
  setVendorAbsorbServiceFee: (id: string, enabled: boolean) =>
    api.patch(`/api/admin/vendors/${id}/absorb-service-fee`, { enabled }),

  // Experiences (bookable activities)
  getExperiences: () => api.get("/api/admin/experiences"),
  getExperienceById: (id: string) => api.get(`/api/admin/experiences/${id}`),
  createExperience: (data: Record<string, unknown>) =>
    api.post("/api/admin/experiences", data),
  // Create a brand-new organiser (event owner) inline.
  createOrganizer: (data: {
    displayName: string;
    phone: string;
    fullName?: string;
    logoUrl?: string;
  }) => api.post("/api/admin/organizers", data),
  // Edit an organiser's branding (logo/name) after creation.
  updateOrganizer: (
    id: string,
    data: { displayName?: string; logoUrl?: string },
  ) => api.patch(`/api/admin/organizers/${id}`, data),
  updateExperience: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/admin/experiences/${id}`, data),
  deleteExperience: (id: string) =>
    api.delete(`/api/admin/experiences/${id}`),
  getExperienceBookings: (id: string) =>
    api.get(`/api/admin/experiences/${id}/bookings`),
  // Super-admin: all event tickets across every event.
  getAllEventTickets: (params?: { paid?: boolean; experienceId?: string }) =>
    api.get("/api/admin/event-tickets", { params }),
  addExperienceOption: (id: string, data: Record<string, unknown>) =>
    api.post(`/api/admin/experiences/${id}/options`, data),
  updateExperienceOption: (
    id: string,
    optionId: string,
    data: Record<string, unknown>,
  ) => api.patch(`/api/admin/experiences/${id}/options/${optionId}`, data),
  deleteExperienceOption: (id: string, optionId: string) =>
    api.delete(`/api/admin/experiences/${id}/options/${optionId}`),

  // Featured vendors (admin-curated placement)
  getFeaturedVendors: () =>
    api.get("/api/subscriptions/admin/featured/vendors"),
  featureVendor: (data: {
    vendorId: string;
    businessType: string;
    businessId: string;
    featureType: string;
    priority: number;
    durationDays: number;
  }) => api.post("/api/subscriptions/admin/featured/vendor", data),
  removeFeaturedVendor: (featuredId: string) =>
    api.delete(`/api/subscriptions/admin/featured/vendor/${featuredId}`),

  // Vendor Applications
  getVendorApplications: (params?: Record<string, unknown>) =>
    api.get("/api/admin/vendor-applications", { params }),
  getVendorApplicationById: (id: string) =>
    api.get(`/api/admin/vendor-applications/${id}`),
  approveApplication: (id: string) =>
    api.patch(`/api/admin/vendor-applications/${id}/approve`),
  rejectApplication: (id: string, reason: string) =>
    api.patch(`/api/admin/vendor-applications/${id}/reject`, { reason }),

  // Orders
  getOrders: (params?: Record<string, unknown>) =>
    api.get("/api/admin/orders", { params }),
  getOrderById: (id: string) => api.get(`/api/admin/orders/${id}`),
  updateOrderStatus: (id: string, status: string) =>
    api.patch(`/api/admin/orders/${id}/status`, { status }),
  cancelOrderItems: (
    id: string,
    itemIds: string[],
    reason: string,
    note?: string,
  ) =>
    api.patch(`/api/admin/orders/${id}/cancel-items`, {
      itemIds,
      reason,
      note,
    }),
  markOrderPaid: (
    id: string,
    sendVendorPayout: boolean,
    reference?: string,
    note?: string,
  ) =>
    api.patch(`/api/admin/orders/${id}/mark-paid`, {
      sendVendorPayout,
      reference,
      note,
    }),
  refundOrder: (
    id: string,
    amount?: number,
    reason?: string,
    reference?: string,
    note?: string,
    cancelOrder?: boolean,
  ) =>
    api.patch(`/api/admin/orders/${id}/refund`, {
      amount,
      reason,
      reference,
      note,
      cancelOrder,
    }),
  // Send a one-off push notification to a specific order's customer.
  notifyOrderCustomer: (id: string, title: string, message: string) =>
    api.post(`/api/admin/orders/${id}/notify-customer`, { title, message }),
  // Current admin's own privileges (e.g. super admin) — used to gate
  // actions client-side; the server independently enforces the same check.
  getMe: () => api.get("/api/admin/me"),
  assignDriver: (orderId: string, driverId: string) =>
    api.patch(`/api/admin/orders/${orderId}/assign-driver`, { driverId }),

  // Staff Advances (IOUs)
  getStaffAdvances: (params?: Record<string, unknown>) =>
    api.get("/api/admin/staff-advances", { params }),
  createStaffAdvance: (data: {
    personName: string;
    amount: number;
    category: string;
    reason: string;
    relatedOrderId?: string;
  }) => api.post("/api/admin/staff-advances", data),
  settleStaffAdvance: (id: string) =>
    api.patch(`/api/admin/staff-advances/${id}/settle`),
  deleteStaffAdvance: (id: string) =>
    api.delete(`/api/admin/staff-advances/${id}`),

  // Payments
  getPayments: (params?: Record<string, unknown>) =>
    api.get("/api/admin/payments", { params }),
  getPayouts: (params?: Record<string, unknown>) =>
    api.get("/api/admin/payouts", { params }),

  // Finance
  getFinanceOverview: (period?: string) =>
    api.get("/api/admin/finance/overview", {
      params: period ? { period } : {},
    }),
  getFinanceTransactions: (params: {
    period?: string;
    type?: "orders" | "express";
    page?: number;
    limit?: number;
  }) => api.get("/api/admin/finance/transactions", { params }),
  // Maintenance: create missing VendorEarning ledger records for DELIVERED
  // orders that never got one. Idempotent — safe to run repeatedly.
  backfillVendorEarnings: () =>
    api.post("/api/admin/finance/backfill-vendor-earnings"),

  // Drivers
  getDrivers: (params?: Record<string, unknown>) =>
    api.get("/api/admin/drivers", { params }),
  getDriverById: (id: string) => api.get(`/api/admin/drivers/${id}`),
  createDriver: (data: Record<string, unknown>) =>
    api.post("/api/admin/drivers", data),
  updateDriver: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/drivers/${id}`, data),
  updateDriverType: (
    id: string,
    payload: {
      driverType: "SYSTEM" | "THIRD_PARTY";
      thirdPartyRate?: number | null;
    },
  ) => api.patch(`/api/admin/drivers/${id}/type`, payload),
  resetDriverPassword: (id: string, newPassword?: string) =>
    api.patch(
      `/api/admin/drivers/${id}/reset-password`,
      newPassword ? { newPassword } : {},
    ),
  deleteDriver: (id: string) => api.delete(`/api/admin/drivers/${id}`),
  approveDriver: (id: string) => api.patch(`/api/admin/drivers/${id}/approve`),
  rejectDriver: (id: string) => api.patch(`/api/admin/drivers/${id}/reject`),
  // Vehicle-based driver assignment
  getAvailableDrivers: () => api.get("/api/drivers/available"),
  getCompatibleDriversForOrder: (orderId: string) =>
    api.get(`/api/drivers/compatible/${orderId}`),
  getDriversByVehicleType: (vehicleType: string) =>
    api.get(`/api/drivers/vehicle-type/${vehicleType}`),

  // Categories
  getCategories: (params?: Record<string, unknown>) =>
    api.get("/api/admin/categories", { params }),
  getCategoryById: (id: string) => api.get(`/api/admin/categories/${id}`),
  createCategory: (data: Record<string, unknown>) =>
    api.post("/api/admin/categories", data),
  updateCategory: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/api/admin/categories/${id}`),

  // Subcategories
  getSubcategories: (params?: Record<string, unknown>) =>
    api.get("/api/admin/subcategories", { params }),
  getSubcategoryById: (id: string) => api.get(`/api/admin/subcategories/${id}`),
  createSubcategory: (data: Record<string, unknown>) =>
    api.post("/api/admin/subcategories", data),
  updateSubcategory: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/subcategories/${id}`, data),
  deleteSubcategory: (id: string) =>
    api.delete(`/api/admin/subcategories/${id}`),

  // Promo Codes
  getPromoCodes: (params?: Record<string, unknown>) =>
    api.get("/api/admin/promocodes", { params }),
  getPromoCodeById: (id: string) => api.get(`/api/admin/promocodes/${id}`),
  createPromoCode: (data: Record<string, unknown>) =>
    api.post("/api/admin/promocodes", data),
  updatePromoCode: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/promocodes/${id}`, data),
  deletePromoCode: (id: string) => api.delete(`/api/admin/promocodes/${id}`),

  // Notifications
  getNotifications: (params?: Record<string, unknown>) =>
    api.get("/api/admin/notifications", { params }),
  sendNotification: (data: Record<string, unknown>) =>
    api.post("/api/admin/notifications", data),
  deleteNotification: (id: string) =>
    api.delete(`/api/admin/notifications/${id}`),

  // Analytics
  getAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/analytics", { params }),
  getRevenueAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/analytics/revenue", { params }),
  getOrderAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/analytics/orders", { params }),

  // Reports
  generateReport: (
    type: string,
    params?: Record<string, unknown> | undefined,
  ) => api.post("/api/admin/reports/generate", { type, ...(params ?? {}) }),
  getReports: () => api.get("/api/admin/reports"),

  // TeranGO Official Store
  getTerangoStore: () => api.get("/api/admin/terango-store"),
  getTerangoStoreDashboard: () => api.get("/api/admin/terango-store/dashboard"),
  getTerangoStoreOrders: (params?: Record<string, unknown>) =>
    api.get("/api/admin/terango-store/orders", { params }),
  updateTerangoStoreOrderStatus: (orderId: string, status: string) =>
    api.patch(`/api/admin/terango-store/orders/${orderId}/status`, { status }),
  assignTerangoStoreDriver: (orderId: string, driverId: string) =>
    api.patch(`/api/admin/terango-store/orders/${orderId}/assign-driver`, {
      driverId,
    }),
  updateTerangoStoreSettings: (data: Record<string, unknown>) =>
    api.put("/api/admin/terango-store/settings", data),
  getTerangoStoreDrivers: () =>
    api.get("/api/admin/terango-store/available-drivers"),
  setupTerangoStore: () => api.post("/api/admin/terango-products/setup"),

  // Express Delivery Management
  getExpressDeliveries: (params?: Record<string, unknown>) =>
    api.get("/api/express-delivery", { params }),
  getExpressDeliveryById: (id: string) =>
    api.get(`/api/express-delivery/${id}`),
  getUrgentExpressDeliveries: () => api.get("/api/express-delivery/urgent"),
  approveExpressDeliveryForPayment: (id: string, note?: string) =>
    api.post(`/api/express-delivery/${id}/admin-approve-payment`, { note }),
  assignExpressDelivery: (id: string, driverId?: string) =>
    api.post(`/api/express-delivery/${id}/assign`, driverId ? { driverId } : {}),
  updateExpressDeliveryStatus: (
    id: string,
    status: string,
    data?: Record<string, unknown>,
  ) => api.put(`/api/express-delivery/${id}/status`, { status, ...data }),
  confirmExpressDelivery: (id: string, reason: string) =>
    api.post(`/api/express-delivery/${id}/admin-confirm`, { reason }),
  cancelExpressDelivery: (id: string, reason?: string) =>
    api.post(`/api/express-delivery/${id}/admin-cancel`, { reason }),
  reassignExpressDelivery: (id: string, driverId: string) =>
    api.post(`/api/express-delivery/${id}/reassign`, { driverId }),
  // Send a one-off push notification to an express delivery's customer.
  notifyExpressCustomer: (id: string, title: string, message: string) =>
    api.post(`/api/express-delivery/${id}/notify-customer`, { title, message }),
  // Mark an express delivery as paid (manual/remote payment).
  markExpressPaid: (id: string, reference?: string, note?: string) =>
    api.post(`/api/express-delivery/${id}/mark-paid`, { reference, note }),
  // Refund an express delivery (optionally cancelling it too).
  refundExpress: (
    id: string,
    amount?: number,
    reason?: string,
    reference?: string,
    note?: string,
    cancelDelivery?: boolean,
  ) =>
    api.post(`/api/express-delivery/${id}/refund`, {
      amount,
      reason,
      reference,
      note,
      cancelDelivery,
    }),
  getExpressMetrics: () => api.get("/api/express-delivery/metrics/dashboard"),

  // Express Delivery Tracking
  getExpressDeliveryTracking: (id: string) =>
    api.get(`/api/express-delivery/${id}/tracking`),
  getExpressDeliveryTimeline: (id: string) =>
    api.get(`/api/express-delivery/${id}/timeline`),

  // Express Driver Management
  getExpressCapableDrivers: () => api.get("/api/drivers/express-capable"),
  updateDriverExpressCapability: (driverId: string, enabled: boolean) =>
    api.patch(`/api/admin/drivers/${driverId}/express-capability`, { enabled }),
  getExpressDriverPerformance: (driverId?: string) =>
    api.get(
      `/api/admin/express-analytics/driver-performance${driverId ? `/${driverId}` : ""}`,
    ),

  // Express Analytics & Reports
  getExpressAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/express-analytics", { params }),
  getExpressRevenueAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/express-analytics/revenue", { params }),
  getExpressDeliveryAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/express-analytics/deliveries", { params }),
  getExpressPerformanceAnalytics: (params?: Record<string, unknown>) =>
    api.get("/api/admin/express-analytics/performance", { params }),

  // Delivery Towns Management
  getDeliveryTowns: (params?: Record<string, unknown>) =>
    api.get("/api/admin/delivery-towns", { params }),
  getDeliveryTownById: (id: string) =>
    api.get(`/api/admin/delivery-towns/${id}`),
  createDeliveryTown: (data: Record<string, unknown>) =>
    api.post("/api/admin/delivery-towns", data),
  updateDeliveryTown: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/delivery-towns/${id}`, data),
  deleteDeliveryTown: (id: string) =>
    api.delete(`/api/admin/delivery-towns/${id}`),
  toggleDeliveryTownStatus: (id: string) =>
    api.patch(`/api/admin/delivery-towns/${id}/toggle`),

  // Restaurants Management (Admin)
  getRestaurants: (params?: Record<string, unknown>) =>
    api.get("/api/admin/restaurants", { params }),
  updateRestaurant: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/admin/restaurants/${id}`, data),
  deleteRestaurant: (id: string) => api.delete(`/api/admin/restaurants/${id}`),

  // Shops Management (Admin)
  getShops: (params?: Record<string, unknown>) =>
    api.get("/api/admin/shops", { params }),
  updateShop: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/admin/shops/${id}`, data),
  deleteShop: (id: string) => api.delete(`/api/admin/shops/${id}`),

  // Pharmacies Management (Admin)
  updatePharmacy: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/admin/pharmacies/${id}`, data),

  // Update any business's fields (incl. openingHours) by type
  updateBusiness: (
    type: "RESTAURANT" | "SHOP" | "PHARMACY",
    id: string,
    data: Record<string, unknown>,
  ) => {
    const path =
      type === "RESTAURANT"
        ? `/api/admin/restaurants/${id}`
        : type === "SHOP"
          ? `/api/admin/shops/${id}`
          : `/api/admin/pharmacies/${id}`;
    return api.patch(path, data);
  },

  // Generic methods for direct API calls (for flexibility)
  get: (url: string, config?: Record<string, unknown>) => api.get(url, config),
  post: (url: string, data?: Record<string, unknown>) => api.post(url, data),
  put: (url: string, data?: Record<string, unknown>) => api.put(url, data),
  patch: (url: string, data?: Record<string, unknown>) => api.patch(url, data),
  delete: (url: string) => api.delete(url),
};

// Vendor-facing API helpers (for vendor portal pages)
export const vendorApi = {
  // payouts for the currently authenticated vendor
  getPayouts: (params?: Record<string, unknown>) =>
    api.get("/api/vendors/payouts", { params }),

  // Staff management (multi-user vendors — admin only)
  getStaff: () => api.get("/api/vendor/staff"),
  addStaff: (data: { fullName: string; phone: string; role: string }) =>
    api.post("/api/vendor/staff", data),
  updateStaffRole: (staffId: string, role: string) =>
    api.patch(`/api/vendor/staff/${staffId}`, { role }),
  removeStaff: (staffId: string) =>
    api.delete(`/api/vendor/staff/${staffId}`),

  // Shifts (multi-user vendors). Management is admin-only; /current is the live
  // tally for the active shift (same data the cashier sees on the phone).
  getShifts: () => api.get("/api/vendor/shifts"),
  getCurrentShift: () => api.get("/api/vendor/shifts/current"),
  getShiftSummary: (date?: string) =>
    api.get("/api/vendor/shifts/summary", {
      params: date ? { date } : undefined,
    }),
  createShift: (data: { name: string; startTime: string; endTime: string }) =>
    api.post("/api/vendor/shifts", data),
  updateShift: (
    shiftId: string,
    data: Partial<{
      name: string;
      startTime: string;
      endTime: string;
      isActive: boolean;
    }>,
  ) => api.patch(`/api/vendor/shifts/${shiftId}`, data),
  removeShift: (shiftId: string) =>
    api.delete(`/api/vendor/shifts/${shiftId}`),
};

// ─── KërSpace Real Estate API ─────────────────────────────────────────────────
export const kerspaceApi = {
  // Stats
  getStats: () => api.get("/api/admin/kerspace/stats"),

  // Properties
  getProperties: (params?: Record<string, unknown>) =>
    api.get("/api/admin/kerspace/properties", { params }),
  createProperty: (data: Record<string, unknown>) =>
    api.post("/api/admin/kerspace/properties", data),
  updateProperty: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/kerspace/properties/${id}`, data),
  deleteProperty: (id: string) =>
    api.delete(`/api/admin/kerspace/properties/${id}`),

  // Images
  addPropertyImage: (
    propertyId: string,
    data: { url: string; isPrimary?: boolean; order?: number },
  ) => api.post(`/api/admin/kerspace/properties/${propertyId}/images`, data),
  deletePropertyImage: (imageId: string) =>
    api.delete(`/api/admin/kerspace/properties/images/${imageId}`),

  // Inquiries
  getInquiries: (params?: Record<string, unknown>) =>
    api.get("/api/admin/kerspace/inquiries", { params }),
  updateInquiryStatus: (id: string, status: string) =>
    api.patch(`/api/admin/kerspace/inquiries/${id}/status`, { status }),

  // Appointments
  getAppointments: (params?: Record<string, unknown>) =>
    api.get("/api/admin/kerspace/appointments", { params }),
  updateAppointmentStatus: (id: string, status: string) =>
    api.patch(`/api/admin/kerspace/appointments/${id}/status`, { status }),

  // Property moderation (approve/reject agent-submitted listings)
  reviewProperty: (
    id: string,
    data: { reviewStatus: string; reviewNotes?: string },
  ) => api.patch(`/api/admin/kerspace/properties/${id}/review`, data),

  // Agents
  getAgents: (params?: Record<string, unknown>) =>
    api.get("/api/admin/kerspace/agents", { params }),
  createAgent: (data: Record<string, unknown>) =>
    api.post("/api/admin/kerspace/agents", data),
  updateAgentStatus: (
    id: string,
    data: { isActive?: boolean; isVerified?: boolean },
  ) => api.patch(`/api/admin/kerspace/agents/${id}/status`, data),
  updateAgent: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/admin/kerspace/agents/${id}`, data),

  // Agent applications
  getAgentApplications: (params?: Record<string, unknown>) =>
    api.get("/api/admin/kerspace/agent-applications", { params }),
  getAgentApplicationStats: () =>
    api.get("/api/admin/kerspace/agent-applications/stats"),
  updateAgentApplicationStatus: (
    id: string,
    data: { status: string; reviewNotes?: string },
  ) => api.patch(`/api/admin/kerspace/agent-applications/${id}/status`, data),
};

export const teranProApi = {
  // Stats
  getStats: () => api.get("/api/admin/teranpro/stats"),

  // Categories
  getCategories: (params?: Record<string, unknown>) =>
    api.get("/api/admin/teranpro/categories", { params }),
  createCategory: (data: Record<string, unknown>) =>
    api.post("/api/admin/teranpro/categories", data),
  updateCategory: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/teranpro/categories/${id}`, data),
  deleteCategory: (id: string) =>
    api.delete(`/api/admin/teranpro/categories/${id}`),

  // Services
  getServices: (params?: Record<string, unknown>) =>
    api.get("/api/admin/teranpro/services", { params }),
  getServiceById: (id: string) => api.get(`/api/admin/teranpro/services/${id}`),
  createService: (data: Record<string, unknown>) =>
    api.post("/api/admin/teranpro/services", data),
  updateService: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/teranpro/services/${id}`, data),
  deleteService: (id: string) =>
    api.delete(`/api/admin/teranpro/services/${id}`),
  toggleActive: (id: string) =>
    api.patch(`/api/admin/teranpro/services/${id}/toggle-active`),
  toggleFeatured: (id: string) =>
    api.patch(`/api/admin/teranpro/services/${id}/toggle-featured`),
  toggleVerified: (id: string) =>
    api.patch(`/api/admin/teranpro/services/${id}/toggle-verified`),
};

export const furnitureApi = {
  // Stats
  getStats: () => api.get("/api/admin/furniture/stats"),

  // Categories
  getCategories: (params?: Record<string, unknown>) =>
    api.get("/api/admin/furniture/categories", { params }),
  createCategory: (data: Record<string, unknown>) =>
    api.post("/api/admin/furniture/categories", data),
  updateCategory: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/furniture/categories/${id}`, data),
  deleteCategory: (id: string) =>
    api.delete(`/api/admin/furniture/categories/${id}`),

  // Listings
  getListings: (params?: Record<string, unknown>) =>
    api.get("/api/admin/furniture/listings", { params }),
  getListingById: (id: string) =>
    api.get(`/api/admin/furniture/listings/${id}`),
  createListing: (data: Record<string, unknown>) =>
    api.post("/api/admin/furniture/listings", data),
  updateListing: (id: string, data: Record<string, unknown>) =>
    api.put(`/api/admin/furniture/listings/${id}`, data),
  deleteListing: (id: string) =>
    api.delete(`/api/admin/furniture/listings/${id}`),
  toggleActive: (id: string) =>
    api.patch(`/api/admin/furniture/listings/${id}/toggle-active`),
  toggleFeatured: (id: string) =>
    api.patch(`/api/admin/furniture/listings/${id}/toggle-featured`),
  toggleVerified: (id: string) =>
    api.patch(`/api/admin/furniture/listings/${id}/toggle-verified`),
};

export default api;
