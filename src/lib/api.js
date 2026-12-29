import axios from 'axios';

/**
 * API Service Layer
 * Centralized service for all backend API calls
 */

// Base API URL - should match backend port (5001)
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

// Enable/disable detailed logging
const ENABLE_API_LOGGING = true;

// Logger utility
const logger = {
  request: (config) => {
    if (!ENABLE_API_LOGGING) return;
    console.group(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
    console.log('📍 Full URL:', `${config.baseURL}${config.url}`);
    console.log('📋 Headers:', config.headers);
    if (config.data) console.log('📦 Body:', config.data);
    if (config.params) console.log('🔍 Params:', config.params);
    console.groupEnd();
  },
  response: (response) => {
    if (!ENABLE_API_LOGGING) return;
    console.group(`✅ API Response: ${response.config.method?.toUpperCase()} ${response.config.url}`);
    console.log('📊 Status:', response.status, response.statusText);
    console.log('📦 Data:', response.data);
    console.groupEnd();
  },
  error: (error) => {
    if (!ENABLE_API_LOGGING) return;
    console.group(`❌ API Error: ${error.config?.method?.toUpperCase()} ${error.config?.url}`);
    if (error.response) {
      console.log('📊 Status:', error.response.status, error.response.statusText);
      console.log('📦 Error Data:', error.response.data);
    } else if (error.request) {
      console.log('🔌 No Response - Server may be down or CORS issue');
      console.log('📍 Request URL:', error.config?.baseURL + error.config?.url);
    } else {
      console.log('⚠️ Error:', error.message);
    }
    console.groupEnd();
  }
};

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds for slow queries
  withCredentials: true, // Enable CORS credentials
});

console.log('🔗 API Base URL configured:', API_BASE_URL);

// Request interceptor - Add JWT token to all requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    logger.request(config);
    return config;
  },
  (error) => {
    logger.error(error);
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
api.interceptors.response.use(
  (response) => {
    logger.response(response);
    return response;
  },
  (error) => {
    logger.error(error);

    if (error.response) {
      // Server responded with error
      const { status, data } = error.response;

      // Handle 401 Unauthorized - redirect to login
      if (status === 401) {
        console.warn('🔐 Unauthorized - Clearing auth and redirecting to login');
        localStorage.removeItem('authToken');
        localStorage.removeItem('authRole');
        localStorage.removeItem('authUser');
        window.location.href = '/login';
      }

      // Handle other errors - extract message from various formats
      let errorMessage = 'An error occurred';
      if (typeof data === 'string') {
        errorMessage = data;
      } else if (data?.message) {
        errorMessage = data.message;
      } else if (data?.error?.message) {
        errorMessage = data.error.message;
      } else if (data?.error && typeof data.error === 'string') {
        errorMessage = data.error;
      } else if (data?.error) {
        // If error is still an object, stringify it
        errorMessage = JSON.stringify(data.error);
      }
      return Promise.reject(new Error(errorMessage));
    } else if (error.request) {
      // Request made but no response
      console.error('🔌 Network Error - Check if backend is running on port 5001');
      return Promise.reject(new Error('No response from server. Please check your connection.'));
    } else {
      // Something else happened
      return Promise.reject(error);
    }
  }
);

// ==================== Authentication APIs ====================

export const authAPI = {
  /**
   * Login user
   * @param {string} email 
   * @param {string} password 
   */
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },

  /**
   * Get current user profile
   */
  getCurrentUser: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  /**
   * Logout user
   */
  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },

  /**
   * Change user password
   * @param {Object} data { old_password, new_password, confirm_password }
   */
  changePassword: async (data) => {
    const response = await api.put('/auth/change-password', data);
    return response.data;
  },

  /**
   * Get dynamic UI permissions
   */
  getMyPermissions: async () => {
    const response = await api.get('/auth/permissions');
    return response.data;
  },
};

// ==================== Admin APIs ====================

// Marketplace support chat (managers + admins share one inbox)
// Marketplace outreach requests (sites clients asked for) – role: 'admin' | 'manager'
// Contact Finder (admin) – public e-mails + social profiles of one website (nothing saved)
export const contactFinderAPI = {
  check: async (domain) => (await api.post('/admin/contact-finder/check', { domain }, { timeout: 120000 })).data.result,
};

export const outreachAPI = {
  list: async (role, params = {}) => (await api.get(`/${role}/marketplace/outreach`, { params })).data,
  setStatus: async (role, id, status) => (await api.put(`/${role}/marketplace/outreach/${id}`, { status })).data, // not_possible | requested
  members: async (role) => (await api.get(`/${role}/marketplace/outreach/members`)).data,
  assign: async (role, id, userId) => (await api.put(`/${role}/marketplace/outreach/${id}/assign`, { user_id: userId })).data,
  saveDetails: async (role, id, details) => (await api.put(`/${role}/marketplace/outreach/${id}/details`, { details })).data,
  approve: async (role, id, details) => (await api.post(`/${role}/marketplace/outreach/${id}/approve`, { details })).data,
  sendBack: async (role, id, note) => (await api.post(`/${role}/marketplace/outreach/${id}/send-back`, { note })).data,
};

// Client Analyzer (admin + manager) – role: 'admin' | 'manager'
export const clientAnalyzerAPI = {
  config: async (role) => (await api.get(`/${role}/client-analyzer/config`)).data,
  teams: async (role) => (await api.get(`/${role}/client-analyzer/teams`)).data,
  list: async (role, params = {}) => (await api.get(`/${role}/client-analyzer/projects`, { params })).data,
  create: async (role, body) => (await api.post(`/${role}/client-analyzer/projects`, body)).data,
  get: async (role, id) => (await api.get(`/${role}/client-analyzer/projects/${id}`)).data,
  update: async (role, id, body) => (await api.put(`/${role}/client-analyzer/projects/${id}`, body)).data,
  remove: async (role, id) => (await api.delete(`/${role}/client-analyzer/projects/${id}`)).data,
  refresh: async (role, id, deep) => (await api.post(`/${role}/client-analyzer/projects/${id}/refresh`, { deep })).data,
  addItems: async (role, id, items) => (await api.post(`/${role}/client-analyzer/projects/${id}/items`, { items })).data,
  updateItem: async (role, id, itemId, body) => (await api.put(`/${role}/client-analyzer/projects/${id}/items/${itemId}`, body)).data,
  removeItem: async (role, id, itemId) => (await api.delete(`/${role}/client-analyzer/projects/${id}/items/${itemId}`)).data,
  pushOutreach: async (role, id, itemIds) => (await api.post(`/${role}/client-analyzer/projects/${id}/push-outreach`, { item_ids: itemIds })).data,
  createOrder: async (role, id, body) => (await api.post(`/${role}/client-analyzer/projects/${id}/create-order`, body)).data,
  buildContent: async (role, id, settings = {}) => (await api.post(`/${role}/client-analyzer/projects/${id}/content`, settings)).data, // { posts_per_month, months, start_month }
  contentXlsx: async (role, id) => (await api.get(`/${role}/client-analyzer/projects/${id}/content.xlsx`, { responseType: 'blob', timeout: 120000 })).data,
  suggestPlan: async (role, id) => (await api.post(`/${role}/client-analyzer/projects/${id}/suggest-plan`, {})).data,
  addPackage: async (role, id, code, quantity = 1) => (await api.post(`/${role}/client-analyzer/projects/${id}/add-package`, { code, quantity })).data,
  applyPlan: async (role, id, sections) => (await api.post(`/${role}/client-analyzer/projects/${id}/apply-plan`, sections ? { sections } : {})).data,
};

// Marketplace package orders (PBN / Press Release) – role: 'admin' | 'manager'
export const packageOrdersAPI = {
  list: async (role, params = {}) => (await api.get(`/${role}/package-orders`, { params })).data,
  update: async (role, id, body) => (await api.put(`/${role}/package-orders/${id}`, body)).data, // { status?, report?, report_note?, deliver? }
  cancel: async (role, id, reason) => (await api.post(`/${role}/package-orders/${id}/cancel`, { reason })).data,
  sendPartner: async (role, id, body) => (await api.post(`/${role}/package-orders/${id}/send-partner`, body)).data, // { title, doc_url }
  importSheet: async (role, id) => (await api.post(`/${role}/package-orders/${id}/import-sheet`)).data, // read the links from the partner's Google Sheet
  packages: async (role) => (await api.get(`/${role}/packages`)).data,
  savePackage: async (code, body) => (await api.put(`/admin/packages/${code}`, body)).data,
};

// Outreach Team panel (a member's own tasks)
export const outreachTeamAPI = {
  dashboard: async () => (await api.get('/outreach/dashboard')).data,
  tasks: async (status = 'todo') => (await api.get('/outreach/tasks', { params: { status } })).data,
  save: async (id, details) => (await api.put(`/outreach/tasks/${id}`, { details })).data,
  submit: async (id, details) => (await api.post(`/outreach/tasks/${id}/submit`, { details })).data,
  notifications: async () => (await api.get('/outreach/notifications')).data,
  readNotifications: async (id) => (await api.post('/outreach/notifications/read', id ? { id } : {})).data,
};

export const supportAPI = {
  conversations: async (params = {}) => (await api.get('/support/conversations', { params })).data,
  conversation: async (id) => (await api.get(`/support/conversations/${id}`)).data,
  send: async (id, body) => (await api.post(`/support/conversations/${id}/messages`, body)).data,
  read: async (id) => (await api.post(`/support/conversations/${id}/read`, {})).data,
  start: async (body) => (await api.post('/support/start', body)).data,
  unread: async () => (await api.get('/support/unread')).data,
  upload: async (file) => {
    const form = new FormData();
    form.append('file', file);
    return (await api.post('/support/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

export const adminAPI = {
  // Marketplace pricing: blogger price ranges → marketplace price (per marketplace)
  getMarketplacePricing: async (marketplace = 'whitelabel') => {
    const response = await api.get('/admin/marketplace/pricing', { params: { marketplace } });
    return response.data;
  },
  // kind: 'normal' (Guest Post / Niche Edit prices) or 'fc' (FC prices)
  // Marketplace clients: plans + free sites
  // Marketplace SEO Audits: clients' full audits (who, how paid, real cost) + the audit price
  getMarketplaceAudits: async (params = {}) => (await api.get('/admin/marketplace/audits', { params })).data,
  updateAuditPrice: async (audit) => (await api.put('/admin/marketplace/audit-price', { audit })).data,
  getMarketplaceClients: async (params = {}) => (await api.get('/admin/marketplace/clients', { params })).data,
  getMarketplaceClientPlan: async (id) => (await api.get(`/admin/marketplace/clients/${id}/plan`)).data,
  grantMarketplaceClientPro: async (id, note) => (await api.post(`/admin/marketplace/clients/${id}/grant-pro`, { note })).data,
  addMarketplaceClientCredit: async (id, amount, note) => (await api.post(`/admin/marketplace/clients/${id}/wallet-credit`, { amount, note })).data,
  reactivateMarketplaceClient: async (id, note) => (await api.post(`/admin/marketplace/clients/${id}/reactivate`, { note })).data,
  getMarketplaceFreeSites: async () => (await api.get('/admin/marketplace/free-sites')).data,
  getMarketplacePaymentSettings: async (params) => (await api.get('/admin/marketplace/payment-settings', { params })).data, // { refresh: 1 } fetches today's ₹ rate now
  saveMarketplacePaymentSettings: async (body) => (await api.put('/admin/marketplace/payment-settings', body)).data, // { inr_rate_mode, inr_rate_markup_pct | inr_per_usd, fees }
  saveMarketplaceFreeSites: async (domains) => (await api.put('/admin/marketplace/free-sites', { domains })).data,
  saveMarketplacePricing: async (marketplace, rules, kind = 'normal') => {
    const response = await api.put('/admin/marketplace/pricing', { marketplace, rules, kind });
    return response.data;
  },

  // Users
  getUsers: async (filters = {}) => {
    const response = await api.get('/admin/users', { params: filters });
    return response.data;
  },
  getBloggerStats: async (params = {}) => {
    const response = await api.get('/admin/bloggers-stats', { params });
    return response.data;
  },
  // Bloggers clean-up: all matching ids (same filters as the list), bulk deactivate, bulk safe delete (≤200 per call)
  getBloggerIds: async (params = {}) => (await api.get('/admin/bloggers/ids', { params, timeout: 120000 })).data,
  bulkBloggerStatus: async (ids, status) => (await api.post('/admin/bloggers/bulk-status', { ids, status }, { timeout: 120000 })).data,
  bulkDeleteBloggers: async (ids) => (await api.post('/admin/bloggers/bulk-delete', { ids }, { timeout: 300000 })).data,
  getBloggerPerformance: async (id) => {
    const response = await api.get(`/admin/bloggers/${id}/performance`);
    return response.data;
  },
  getFinancialReport: async (filters = {}) => {
    const response = await api.get('/admin/reports/financial', { params: filters });
    return response.data;
  },

  resetUserPassword: async (id) => {
    const response = await api.put(`/admin/users/${id}/reset-password`);
    return response.data;
  },

  createUser: async (userData) => {
    const response = await api.post('/admin/users', userData);
    return response.data;
  },

  updateUser: async (userId, updates) => {
    const response = await api.put(`/admin/users/${userId}`, updates);
    return response.data;
  },

  deleteUser: async (userId) => {
    const response = await api.delete(`/admin/users/${userId}`);
    return response.data;
  },

  // Permanently delete a blogger (refused if they have any order/payment/wallet history)
  deleteBlogger: async (bloggerId) => {
    const response = await api.delete(`/admin/bloggers/${bloggerId}`);
    return response.data;
  },

  // Reasons a blogger can't be deleted (for the grey delete icon tooltip)
  getBloggerDeleteBlockers: async (bloggerId) => {
    const response = await api.get(`/admin/bloggers/${bloggerId}/delete-blockers`);
    return response.data;
  },

  impersonateUser: async (userId) => {
    const response = await api.post(`/admin/users/${userId}/impersonate`);
    return response.data;
  },

  // Websites
  getWebsites: async () => {
    const response = await api.get('/admin/websites');
    return response.data;
  },

  createWebsite: async (websiteData) => {
    const response = await api.post('/admin/websites', websiteData);
    return response.data;
  },

  updateWebsite: async (websiteId, updates) => {
    const response = await api.put(`/admin/websites/${websiteId}`, updates);
    return response.data;
  },

  // Client Orders from Admin
  getClientOrders: async (params = {}) => {
    const response = await api.get('/admin/client-orders', { params });
    return response.data;
  },

  getClientOrderDetail: async (orderId) => (await api.get(`/admin/client-orders/${orderId}`)).data,
  reassignClientOrder: async (orderId, managerId) => {
    const response = await api.put(`/admin/client-orders/${orderId}/reassign`, { manager_id: managerId });
    return response.data;
  },

  getDeletedWebsitesList: async (params = {}) => {
    const response = await api.get('/admin/sites/deleted-list', { params });
    return response.data;
  },

  deleteWebsite: async (websiteId) => {
    const response = await api.put(`/admin/sites/${websiteId}/delete`);
    return response.data;
  },

  restoreWebsite: async (websiteId) => {
    const response = await api.put(`/admin/sites/${websiteId}/restore`);
    return response.data;
  },

  uploadWebsites: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/admin/websites/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Bulk Upload Sites (Format 2)
  uploadSitesExcel: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/admin/sites/upload-excel', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  previewSitesExcel: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/admin/sites/upload-excel-preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  confirmSitesExcel: async (sites) => {
    const response = await api.post('/admin/sites/upload-excel-confirm', { sites });
    return response.data;
  },

  downloadSiteFormat: async () => {
    const response = await api.get('/admin/sites/download-format', { responseType: 'blob' });
    return response.data;
  },

  // Statistics
  getStats: async () => {
    const response = await api.get('/admin/stats');
    return response.data;
  },

  // Dashboard: sites, live links, orders, link pipeline + month-by-month numbers for one year
  getDashboardOverview: async (year) => {
    const response = await api.get('/admin/dashboard/overview', { params: year ? { year } : {} });
    return response.data;
  },

  // Price Charts
  getPriceCharts: async () => {
    const response = await api.get('/admin/price-charts');
    return response.data;
  },

  createPriceChart: async (data) => {
    const response = await api.post('/admin/price-charts', data);
    return response.data;
  },

  updatePriceChart: async (id, updates) => {
    const response = await api.put(`/admin/price-charts/${id}`, updates);
    return response.data;
  },

  deletePriceChart: async (id) => {
    const response = await api.delete(`/admin/price-charts/${id}`);
    return response.data;
  },

  // Tasks (Admin overview)
  getTasks: async (filters = {}) => {
    const response = await api.get('/admin/tasks', { params: filters });
    return response.data;
  },

  // Withdrawals (Admin overview)
  getWithdrawals: async () => {
    const response = await api.get('/admin/withdrawals');
    return response.data;
  },

  // Wallet Management
  getBloggersWallets: async (params = {}) => {
    const response = await api.get('/admin/wallet/bloggers', { params });
    return response.data;
  },

  getPaymentHistory: async (params = {}) => {
    const response = await api.get('/admin/wallet/payment-history', { params });
    return response.data;
  },

  getWithdrawalRequests: async (params = {}) => {
    const response = await api.get('/admin/wallet/withdrawal-requests', { params });
    return response.data;
  },

  approveWithdrawal: async (id) => {
    const response = await api.put(`/admin/wallet/withdrawal-requests/${id}/approve`);
    return response.data;
  },

  rejectWithdrawal: async (id, reason) => {
    const response = await api.put(`/admin/wallet/withdrawal-requests/${id}/reject`, { reason });
    return response.data;
  },

  getInvoiceDetail: async (id) => {
    const response = await api.get(`/admin/wallet/invoices/${id}`);
    return response.data;
  },

  downloadInvoicePdf: async (id) => {
    const response = await api.get(`/admin/wallet/invoices/${id}/pdf`, {
      responseType: 'blob'
    });
    return response.data;
  },

  // Link Completed (Link Inspection)
  getCompletedLinks: async (params = {}) => {
    const response = await api.get('/admin/sites/link-completed', { params });
    return response.data;
  },

  checkLinkStatus: async (data) => {
    const response = await api.post('/admin/sites/check-link-status', data);
    return response.data;
  },

  startBulkCheck: async () => {
    const response = await api.post('/admin/sites/bulk-check');
    return response.data;
  },

  getBulkCheckStatus: async () => {
    const response = await api.get('/admin/sites/bulk-check-status');
    return response.data;
  },

  stopBulkCheck: async () => {
    const response = await api.post('/admin/sites/stop-bulk-check');
    return response.data;
  },

  // Orders (admin orders endpoint)
  getOrders: async (filters = {}) => {
    const response = await api.get('/admin/orders', { params: filters });
    return response.data;
  },

  updateOrder: async (orderId, orderData) => {
    const response = await api.patch(`/admin/orders/${orderId}`, orderData);
    return response.data;
  },

  getOrderDetails: async (orderId) => {
    const response = await api.get(`/admin/orders/${orderId}/details`);
    return response.data;
  },

  // User Password & Permissions
  resetUserPassword: async (userId) => {
    const response = await api.put(`/admin/users/${userId}/reset-password`);
    return response.data;
  },

  changeUserPassword: async (userId, password) => {
    const response = await api.put(`/admin/users/${userId}/change-password`, { password });
    return response.data;
  },

  getUserPermissions: async (userId) => {
    const response = await api.get(`/admin/users/${userId}/permissions`);
    return response.data;
  },

  updateUserPermissions: async (userId, permissions) => {
    const response = await api.put(`/admin/users/${userId}/permissions`, { permissions });
    return response.data;
  },

  // Client Wallet Management
  addManualWalletBalance: async (userId, amount, remarks) => {
    const response = await api.post(`/admin/users/${userId}/wallet/add`, { amount, remarks });
    return response.data;
  },

  withdrawManualWalletBalance: async (userId, amount, remarks) => {
    const response = await api.post(`/admin/users/${userId}/wallet/withdraw`, { amount, remarks });
    return response.data;
  },
};

// ==================== Manager APIs ====================

export const managerAPI = {
  // Dashboard stats
  getDashboard: async () => {
    const response = await api.get('/manager/dashboard');
    return response.data;
  },

  // Link Completed
  getCompletedLinks: async (params = {}) => {
    const response = await api.get('/manager/sites/link-completed', { params });
    return response.data;
  },

  checkLinkStatus: async (data) => {
    const response = await api.post('/manager/sites/check-link-status', data);
    return response.data;
  },

  // Tasks
  getTasks: async (filters = {}) => {
    const response = await api.get('/manager/tasks', { params: filters });
    return response.data;
  },

  getTask: async (taskId) => {
    const response = await api.get(`/manager/tasks/${taskId}`);
    return response.data;
  },

  // Get team members for assignment dropdown
  getTeamMembers: async () => {
    const response = await api.get('/manager/team-members');
    return response.data;
  },

  // Get writers for assignment dropdown
  getWriters: async () => {
    const response = await api.get('/manager/writers');
    return response.data;
  },

  // Get bloggers for assignment dropdown
  getBloggers: async () => {
    const response = await api.get('/manager/bloggers');
    return response.data;
  },

  // Get websites/sites for manager view (with pagination)
  getWebsites: async (params = {}) => {
    const response = await api.get('/manager/websites', { params });
    return response.data;
  },

  // WORKFLOW STEP 1: Create order and push to team
  createOrder: async (orderData) => {
    const response = await api.post('/manager/orders', orderData);
    return response.data;
  },

  assignToTeam: async (taskId, teamId) => {
    const response = await api.patch(`/manager/tasks/${taskId}/assign-team`, {
      team_id: teamId,
    });
    return response.data;
  },

  // WORKFLOW STEP 3: Approve and assign to writer
  assignToWriter: async (taskId, writerId, instructions, websiteDetails = []) => {
    const response = await api.patch(`/manager/tasks/${taskId}/assign`, {
      writer_id: writerId,
      instructions,
      website_details: websiteDetails,
    });
    return response.data;
  },

  // WORKFLOW STEP 5: Approve content and assign to blogger
  approveContent: async (taskId, bloggerId) => {
    const response = await api.patch(`/manager/tasks/${taskId}/approve-content`, {
      blogger_id: bloggerId,
    });
    return response.data;
  },

  returnToWriter: async (taskId, notes) => {
    const response = await api.patch(`/manager/tasks/${taskId}/return-to-writer`, { notes });
    return response.data;
  },

  // WORKFLOW STEP 7: Verify and credit blogger
  finalizeTask: async (taskId) => {
    const response = await api.patch(`/manager/tasks/${taskId}/finalize`);
    return response.data;
  },

  rejectTask: async (taskId, reason) => {
    const response = await api.patch(`/manager/tasks/${taskId}/reject`, { rejection_reason: reason });
    return response.data;
  },


  // Withdrawals
  getWithdrawals: async () => {
    const response = await api.get('/manager/withdrawals');
    return response.data;
  },

  approveWithdrawal: async (withdrawalId) => {
    const response = await api.patch(`/manager/withdrawals/${withdrawalId}/approve`);
    return response.data;
  },

  rejectWithdrawal: async (withdrawalId, reason) => {
    const response = await api.patch(`/manager/withdrawals/${withdrawalId}/reject`, { rejection_reason: reason });
    return response.data;
  },

  // Orders management
  getOrders: async (filters = {}) => {
    const response = await api.get('/manager/orders', { params: filters });
    return response.data;
  },

  updateOrder: async (orderId, orderData) => {
    const response = await api.patch(`/manager/orders/${orderId}`, orderData);
    return response.data;
  },

  getOrderDetails: async (orderId) => {
    const response = await api.get(`/manager/orders/${orderId}/details`);
    return response.data;
  },

  deleteOrder: async (orderId) => {
    const response = await api.delete(`/manager/orders/${orderId}`);
    return response.data;
  },



  getPendingFromTeams: async () => {
    const response = await api.get('/manager/pending-from-teams');
    return response.data;
  },

  getPendingFromWriters: async () => {
    const response = await api.get('/manager/pending-from-writers');
    return response.data;
  },

  approveTeamSubmission: async (taskId) => {
    const response = await api.patch(`/manager/tasks/${taskId}/approve-team`);
    return response.data;
  },

  rejectTeamSubmission: async (taskId, reason) => {
    const response = await api.patch(`/manager/tasks/${taskId}/reject-team`, { reason });
    return response.data;
  },

  // Reject writer submission with website-level rejection
  rejectWriterSubmission: async (taskId, rejectionReason, rejectedWebsites) => {
    const response = await api.patch(`/manager/tasks/${taskId}/reject-writer`, {
      rejection_reason: rejectionReason,
      rejected_websites: rejectedWebsites
    });
    return response.data;
  },

  // search = { order_id, user, domain } – searched across all rejected orders
  getRejectedOrders: async (page = 1, limit = 20, search = {}) => {
    const response = await api.get('/manager/rejected-orders', { params: { page, limit, ...search } });
    return response.data;
  },

  // Sidebar number for Rejected Orders (new since last opened) and clearing it when a list is opened
  getRejectedNewCounts: async () => (await api.get('/manager/rejected-orders/new-counts')).data,
  markRejectedSeen: async (kind) => (await api.post('/manager/rejected-orders/seen', { kind })).data,

  getRejectedWriterOrders: async (page = 1, limit = 20) => {
    const response = await api.get('/manager/rejected-orders/writers', { params: { page, limit } });
    return response.data;
  },

  // WORKFLOW STEP 5 (AUTO-ROUTING): Push tasks to bloggers
  // Each website is automatically assigned to its owner (the vendor who uploaded it)
  pushToBloggers: async (taskId, sendEmail = true) => {
    const response = await api.post(`/manager/tasks/${taskId}/push-to-bloggers`, {
      send_email: sendEmail
    });
    return response.data;
  },

  // Get pending blogger submissions
  getPendingFromBloggers: async () => {
    const response = await api.get('/manager/pending-from-bloggers');
    return response.data;
  },

  // WORKFLOW STEP 7: Manager reviews blogger submission
  // Get blogger submission detail for review
  getBloggerSubmission: async (detailId) => {
    const response = await api.get(`/manager/blogger-submissions/${detailId}`);
    return response.data;
  },

  // Finalize blogger submission - mark complete and credit blogger
  finalizeFromBlogger: async (detailId, creditAmount = null) => {
    const response = await api.post(`/manager/blogger-submissions/${detailId}/finalize`, {
      credit_amount: creditAmount
    });
    return response.data;
  },

  // Reject blogger submission - sends back to blogger with reason
  rejectBloggerSubmission: async (detailId, reason) => {
    const response = await api.post(`/manager/blogger-submissions/${detailId}/reject`, {
      rejection_reason: reason
    });
    return response.data;
  },

  // SUPER WORKFLOW: Create order with direct push to Writer/Blogger (bypass steps)
  createOrderChain: async (orderData, targetStage, websites = [], contentData = null, writerId = null) => {
    const response = await api.post('/manager/orders/create/chain', {
      ...orderData,
      target_stage: targetStage, // 'team' | 'writer' | 'blogger'
      websites,
      content_data: contentData,
      assigned_writer_id: writerId
    });
    return response.data;
  },

  // ==================== CLIENT ORDER MANAGEMENT ====================
  getClientOrders: async (params = {}) => {
    const response = await api.get('/manager/client-orders', { params });
    return response.data;
  },

  getClientOrderDetails: async (orderId) => {
    const response = await api.get(`/manager/client-orders/${orderId}`);
    return response.data;
  },

  updateClientOrder: async (orderId, data) => {
    const response = await api.put(`/manager/client-orders/${orderId}`, data);
    return response.data;
  },

  rejectClientOrder: async (orderId, managerNotes) => {
    const response = await api.post(`/manager/client-orders/${orderId}/reject`, {
      manager_notes: managerNotes
    });
    return response.data;
  },

  pushClientOrderToBlogger: async (orderId, sendEmail = true) => {
    const response = await api.post(`/manager/client-orders/${orderId}/push-to-blogger`, {
      send_email: sendEmail
    });
    return response.data;
  },

  sendClientOrderToWriter: async (orderId, writerId, instructions = '') => {
    const response = await api.post(`/manager/client-orders/${orderId}/send-to-writer`, {
      writer_id: writerId,
      instructions
    });
    return response.data;
  },
};

// ==================== Team APIs ====================

export const teamAPI = {
  getDashboard: async () => {
    const response = await api.get('/team/dashboard');
    return response.data;
  },

  getTasks: async () => {
    const response = await api.get('/team/tasks');
    return response.data;
  },

  // Get tasks assigned by Manager (pending action)
  getAssignedTasks: async () => {
    const response = await api.get('/team/assigned');
    return response.data;
  },

  getTask: async (taskId) => {
    const response = await api.get(`/team/tasks/${taskId}`);
    return response.data;
  },

  createTask: async (taskData) => {
    const response = await api.post('/team/tasks', taskData);
    return response.data;
  },

  // WORKFLOW STEP 2: Submit selected website back to Manager
  submitWebsite: async (taskId, websiteId, notes, suggestedTopicUrl) => {
    const response = await api.patch(`/team/tasks/${taskId}/submit-website`, {
      website_id: websiteId,
      notes,
      suggested_topic_url: suggestedTopicUrl,
    });
    return response.data;
  },

  // Get available websites for selection
  getWebsites: async (filters = {}) => {
    const response = await api.get('/team/websites', { params: filters });
    return response.data;
  },

  // Add a new website 
  addWebsite: async (websiteData) => {
    const response = await api.post('/team/websites', websiteData);
    return response.data;
  },

  // ==================== ORDER NOTIFICATIONS (Push to Manager Flow) ====================
  // Get orders pushed by Manager
  getOrderNotifications: async () => {
    const response = await api.get('/team/order-notifications');
    return response.data;
  },

  // Get specific order for Push to Manager page
  getTaskForPush: async (taskId) => {
    const response = await api.get(`/team/order-notifications/${taskId}`);
    return response.data;
  },

  // "Search Keyword" tab: blog posts of sites within budget that match the keyword
  keywordSearch: async (taskId, params = {}) => {
    const response = await api.get(`/team/order-notifications/${taskId}/keyword-search`, { params });
    return response.data;
  },

  // Live re-check of one post right before it's picked (client link / used in our earlier orders)
  verifyPost: async (taskId, url) => {
    const response = await api.post(`/team/order-notifications/${taskId}/verify-post`, { url });
    return response.data;
  },

  // Keyword score (permalink / H1 / content) for up to 10 post URLs from the search results
  keywordScores: async (taskId, keyword, urls) => {
    const response = await api.post(`/team/order-notifications/${taskId}/keyword-scores`, { keyword, urls });
    return response.data;
  },

  // Submit selected websites for an order (batch)
  submitWebsitesToManager: async (taskId, websiteIds, notes, websiteData = []) => {
    const response = await api.post(`/team/order-notifications/${taskId}/submit`, {
      website_ids: websiteIds,
      notes,
      website_data: websiteData
    });
    return response.data;
  },

  // ==================== COMPLETED ORDERS ====================
  getCompletedOrders: async () => {
    const response = await api.get('/team/completed-orders');
    return response.data;
  },

  getCompletedOrderDetail: async (id) => {
    const response = await api.get(`/team/completed-orders/${id}`);
    return response.data;
  },

  // Get order by ID for detail page
  getOrderById: async (id) => {
    const response = await api.get(`/team/tasks/${id}`);
    return response.data;
  },

  // ==================== REJECTED LINKS ====================
  getRejectedLinks: async () => {
    const response = await api.get('/team/rejected-links');
    return response.data;
  },

  // ==================== THREADS ====================
  getManagers: async () => {
    const response = await api.get('/team/managers');
    return response.data;
  },

  getThreads: async () => {
    const response = await api.get('/team/threads');
    return response.data;
  },

  createThread: async (data) => {
    const response = await api.post('/team/threads', data);
    return response.data;
  },

  getThreadMessages: async (threadId) => {
    const response = await api.get(`/team/threads/${threadId}/messages`);
    return response.data;
  },

  sendMessage: async (threadId, message) => {
    const response = await api.post(`/team/threads/${threadId}/messages`, { message });
    return response.data;
  },

  // ==================== PERMISSIONS ====================
  getMyPermissions: async () => {
    const response = await api.get('/team/permissions');
    return response.data;
  },

  // ==================== PROFILE ====================
  getProfile: async () => {
    const response = await api.get('/team/profile');
    return response.data;
  },

  updateProfile: async (data) => {
    const response = await api.put('/team/profile', data);
    return response.data;
  },

  uploadProfileImage: async (file) => {
    const formData = new FormData();
    formData.append('profile_image', file);
    const response = await api.post('/team/profile/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },
};

// ==================== Writer APIs ====================

export const writerAPI = {
  getTasks: async () => {
    const response = await api.get('/writer/tasks');
    return response.data;
  },

  getTask: async (taskId) => {
    const response = await api.get(`/writer/tasks/${taskId}`);
    return response.data;
  },

  markInProgress: async (taskId) => {
    const response = await api.patch(`/writer/tasks/${taskId}/mark-in-progress`);
    return response.data;
  },

  submitContent: async (taskId, formData) => {
    const response = await api.post(`/writer/tasks/${taskId}/submit-content`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // AI suggestion for one Niche Edit site (saved on the server; regenerate = new paid call)
  getNicheSuggestion: async (taskId, detailId, regenerate = false) => {
    const response = await api.post(`/writer/tasks/${taskId}/niche-suggestions/${detailId}`, { regenerate }, { timeout: 150000 });
    return response.data;
  },

  getDashboard: async () => {
    const response = await api.get('/writer/dashboard');
    return response.data;
  },

  getCompletedOrders: async () => {
    const response = await api.get('/writer/completed-orders');
    return response.data;
  },

  getCompletedOrderDetail: async (id) => {
    const response = await api.get(`/writer/completed-orders/${id}`);
    return response.data;
  },

  rejectTask: async (taskId, reason) => {
    const response = await api.post(`/writer/tasks/${taskId}/reject`, {
      reject_reason: reason,
    });
    return response.data;
  },
};

// ==================== Blogger APIs ====================

export const bloggerAPI = {
  // Guides: help videos the admin adds under More Links → Videos
  getGuides: async () => {
    const response = await api.get('/blogger/guides');
    return response.data;
  },

  // Tasks
  getTasks: async () => {
    const response = await api.get('/blogger/tasks');
    return response.data;
  },

  getTask: async (taskId) => {
    const response = await api.get(`/blogger/tasks/${taskId}`);
    return response.data;
  },

  // WORKFLOW STEP 6: Submit live published URL
  submitLink: async (taskId, liveUrl) => {
    const response = await api.post(`/blogger/tasks/${taskId}/submit-link`, {
      live_url: liveUrl,
    });
    return response.data;
  },

  // Reject task assigned from Manager - sends back with rejection reason
  rejectTask: async (taskId, reason) => {
    const response = await api.post(`/blogger/tasks/${taskId}/reject`, {
      rejection_reason: reason,
    });
    return response.data;
  },

  // Live Link Checker - verify submitted URL contains backlink & anchor
  checkLinkStatus: async (data) => {
    const response = await api.post('/blogger/check-link', data);
    return response.data;
  },

  // Wallet
  getWallet: async () => {
    const response = await api.get('/blogger/wallet');
    return response.data;
  },

  // Withdrawals
  requestWithdrawal: async (amount, notes = '') => {
    const response = await api.post('/blogger/withdrawals/request', { amount, notes });
    return response.data;
  },

  getWithdrawals: async () => {
    const response = await api.get('/blogger/withdrawals');
    return response.data;
  },

  getInvoices: async (params = {}) => {
    const { page = 1, limit = 50 } = params;
    const response = await api.get(`/blogger/invoices?page=${page}&limit=${limit}`);
    return response.data;
  },

  getInvoiceDetail: async (invoiceId) => {
    const response = await api.get(`/blogger/invoices/${invoiceId}`);
    return response.data;
  },

  downloadInvoicePdf: async (invoiceId) => {
    const response = await api.get(`/blogger/invoices/${invoiceId}/pdf`, {
      responseType: 'blob'
    });
    return response.data;
  },

  // Statistics
  getStats: async () => {
    const response = await api.get('/blogger/stats');
    return response.data;
  },

  // Sites Management
  getSites: async (params = {}) => {
    const { page = 1, limit = 50 } = params;
    const response = await api.get(`/blogger/sites?page=${page}&limit=${limit}`);
    return response.data;
  },

  addSite: async (siteData) => {
    const response = await api.post('/blogger/sites', siteData);
    return response.data;
  },

  updateSite: async (siteId, updates) => {
    const response = await api.put(`/blogger/sites/${siteId}`, updates);
    return response.data;
  },

  deleteSite: async (siteId) => {
    const response = await api.delete(`/blogger/sites/${siteId}`);
    return response.data;
  },

  // Notifications
  getNotifications: async () => {
    const response = await api.get('/blogger/notifications');
    return response.data;
  },

  markNotificationRead: async (notificationId) => {
    const response = await api.patch(`/blogger/notifications/${notificationId}/read`);
    return response.data;
  },

  markAllNotificationsRead: async () => {
    const response = await api.patch('/blogger/notifications/read-all');
    return response.data;
  },
};

// ==================== Accountant APIs ====================

export const accountantAPI = {
  // Payments
  getPayments: async (filters = {}) => {
    const response = await api.get('/accountant/payments', { params: filters });
    return response.data;
  },

  markAsPaid: async (paymentId) => {
    const response = await api.patch(`/accountant/payments/${paymentId}/pay`);
    return response.data;
  },
};

// ==================== Client APIs ====================

export const clientAPI = {
  // Dashboard
  getDashboard: async () => {
    const response = await api.get('/client/dashboard');
    return response.data;
  },

  // Link Completed
  getCompletedLinks: async (params = {}) => {
    const response = await api.get('/client/sites/link-completed', { params });
    return response.data;
  },

  checkLinkStatus: async (data) => {
    const response = await api.post('/client/sites/check-link-status', data);
    return response.data;
  },

  // Wallet
  getWallet: async () => {
    const response = await api.get('/client/wallet');
    return response.data;
  },

  // Transactions
  getTransactions: async (params = {}) => {
    const response = await api.get('/client/transactions', { params });
    return response.data;
  },

  // Payments (Razorpay)
  createPaymentOrder: async (amount) => {
    const response = await api.post('/client/payments/create-order', { amount });
    return response.data;
  },

  verifyPayment: async (paymentData) => {
    const response = await api.post('/client/payments/verify', paymentData);
    return response.data;
  },

  // Sites
  getSites: async (params = {}) => {
    const response = await api.get('/client/sites', { params });
    return response.data;
  },

  // Orders
  createOrder: async (orderData) => {
    const response = await api.post('/client/orders', orderData);
    return response.data;
  },

  getOrders: async (params = {}) => {
    const response = await api.get('/client/orders', { params });
    return response.data;
  },

  getOrderDetails: async (orderId) => {
    const response = await api.get(`/client/orders/${orderId}`);
    return response.data;
  },
};

// ==================== Config APIs ====================

export const configAPI = {
  getConfig: async () => {
    const response = await api.get('/config');
    return response.data;
  },

  getConfigValue: async (key) => {
    const response = await api.get(`/config/${key}`);
    return response.data;
  },

  updateConfig: async (key, value, description) => {
    const response = await api.put(`/config/${key}`, { value, description });
    return response.data;
  },
};

// ==================== Chat APIs (Live Chat) ====================

export const chatAPI = {
  // Get users available for chat
  getUsers: async () => {
    const response = await api.get('/chat/users');
    return response.data;
  },

  // Get or create conversation with a user
  getConversation: async (targetUserId) => {
    const response = await api.get(`/chat/conversation/${targetUserId}`);
    return response.data;
  },

  // Get messages for a thread
  getMessages: async (threadId, page = 1, limit = 50) => {
    const response = await api.get(`/chat/messages/${threadId}`, { params: { page, limit } });
    return response.data;
  },

  // Send a message
  sendMessage: async (threadId, message) => {
    const response = await api.post(`/chat/messages/${threadId}`, { message });
    return response.data;
  },

  // Mark messages as read
  markAsRead: async (threadId) => {
    const response = await api.post(`/chat/messages/${threadId}/read`);
    return response.data;
  },

  // Get total unread count
  getUnreadCount: async () => {
    const response = await api.get('/chat/unread-count');
    return response.data;
  },

  // Search users to start new chat
  searchUsers: async (searchTerm) => {
    const response = await api.get('/chat/search-users', { params: { q: searchTerm } });
    return response.data;
  },
};

// ==================== Threads/Tickets APIs ====================

export const threadsAPI = {
  // Get thread stats
  getStats: async () => {
    const response = await api.get('/threads/stats');
    return response.data;
  },

  // Get all threads
  getThreads: async (filters = {}) => {
    const response = await api.get('/threads', { params: filters });
    return response.data;
  },

  // Get thread by ID with messages
  getThread: async (threadId) => {
    const response = await api.get(`/threads/${threadId}`);
    return response.data;
  },

  // Create new thread
  createThread: async (threadData) => {
    const response = await api.post('/threads', threadData);
    return response.data;
  },

  // Add message to thread
  addMessage: async (threadId, message, attachments = null) => {
    const response = await api.post(`/threads/${threadId}/messages`, {
      message,
      attachments
    });
    return response.data;
  },

  // Update thread status
  updateStatus: async (threadId, status) => {
    const response = await api.patch(`/threads/${threadId}/status`, { status });
    return response.data;
  },

  // Update thread details
  updateThread: async (threadId, updates) => {
    const response = await api.put(`/threads/${threadId}`, updates);
    return response.data;
  },

  // Delete thread
  deleteThread: async (threadId) => {
    const response = await api.delete(`/threads/${threadId}`);
    return response.data;
  },
};

// Export default axios instance for custom requests
export default api;
