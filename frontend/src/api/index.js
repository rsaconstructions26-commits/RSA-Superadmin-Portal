import client from './client';
import { downloadFile } from '../utils/download';

export const authApi = {
  login: (payload) => client.post('/auth/superadmin-login', payload).then((r) => r.data),
  me: () => client.get('/auth/me').then((r) => r.data),
};

export const customerApi = {
  list: (params) => client.get('/customers', { params }).then((r) => r.data),
  get: (id) => client.get(`/customers/${id}`).then((r) => r.data),
  create: (payload) => client.post('/customers', payload).then((r) => r.data),
  update: (id, payload) => client.put(`/customers/${id}`, payload).then((r) => r.data),
  remove: (id) => client.delete(`/customers/${id}`).then((r) => r.data),
};

export const deliveryNoteApi = {
  list: (params) => client.get('/delivery-notes', { params }).then((r) => r.data),
  get: (id) => client.get(`/delivery-notes/${id}`).then((r) => r.data),
  create: (payload) => client.post('/delivery-notes', payload).then((r) => r.data),
  update: (id, payload) => client.put(`/delivery-notes/${id}`, payload).then((r) => r.data),
  remove: (id) => client.delete(`/delivery-notes/${id}`).then((r) => r.data),
  setPaymentStatus: (id, paymentStatus) =>
    client.patch(`/delivery-notes/${id}/payment-status`, { paymentStatus }).then((r) => r.data),
  // file: a browser File object (from <input type="file">). Sent as multipart
  // form data since JSON can't carry binary file content.
  uploadVehiclePhoto: (id, file) => {
    const formData = new FormData();
    formData.append('vehiclePhoto', file);
    return client
      .post(`/delivery-notes/${id}/vehicle-photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  removeVehiclePhoto: (id) => client.delete(`/delivery-notes/${id}/vehicle-photo`).then((r) => r.data),
};

export const materialApi = {
  list: (params) => client.get('/materials', { params }).then((r) => r.data),
  get: (id) => client.get(`/materials/${id}`).then((r) => r.data),
  create: (payload) => client.post('/materials', payload).then((r) => r.data),
  update: (id, payload) => client.put(`/materials/${id}`, payload).then((r) => r.data),
  remove: (id) => client.delete(`/materials/${id}`).then((r) => r.data),
};

export const stockApi = {
  summary: () => client.get('/stock').then((r) => r.data),
  lowStock: () => client.get('/stock/low-stock').then((r) => r.data),
  transactions: (materialId) => client.get(`/stock/${materialId}/transactions`).then((r) => r.data),
  ledger: (params) => client.get('/stock/ledger', { params }).then((r) => r.data),
  adjust: (payload) => client.post('/stock/adjust', payload).then((r) => r.data),
};

export const reportApi = {
  dashboard: () => client.get('/reports/dashboard').then((r) => r.data),
  dailyBilling: (date) => client.get('/reports/daily-billing', { params: { date } }).then((r) => r.data),
  dailyMaterialMovement: (date) =>
    client.get('/reports/daily-material-movement', { params: { date } }).then((r) => r.data),
  monthlyRevenue: (year, month) =>
    client.get('/reports/monthly-revenue', { params: { year, month } }).then((r) => r.data),
  monthlyMaterialCost: (year, month) =>
    client.get('/reports/monthly-material-cost', { params: { year, month } }).then((r) => r.data),
  yearlySummary: (year) => client.get('/reports/yearly-summary', { params: { year } }).then((r) => r.data),
  // Authenticated file download (blob + Bearer token) - NOT a plain <a href>,
  // since a plain link navigation can't carry the JWT the API requires.
  exportDeliveryNotesExcel: (params = {}) =>
    downloadFile('/reports/export/delivery-notes.xlsx', params, 'delivery-notes-report.xlsx'),
};

export const settingsApi = {
  get: () => client.get('/settings').then((r) => r.data),
  addParticular: (payload) => client.post('/settings/particulars', payload).then((r) => r.data),
  updateParticular: (id, payload) => client.put(`/settings/particulars/${id}`, payload).then((r) => r.data),
  moveParticular: (id, direction) => client.patch(`/settings/particulars/${id}/move`, { direction }).then((r) => r.data),
  removeParticular: (id) => client.delete(`/settings/particulars/${id}`).then((r) => r.data),
  addCategory: (value) => client.post('/settings/categories', { value }).then((r) => r.data),
  updateCategory: (index, value) => client.put(`/settings/categories/${index}`, { value }).then((r) => r.data),
  moveCategory: (index, direction) =>
    client.patch(`/settings/categories/${index}/move`, { direction }).then((r) => r.data),
  removeCategory: (index) => client.delete(`/settings/categories/${index}`).then((r) => r.data),
  addUnit: (value) => client.post('/settings/units', { value }).then((r) => r.data),
  updateUnit: (index, value) => client.put(`/settings/units/${index}`, { value }).then((r) => r.data),
  moveUnit: (index, direction) => client.patch(`/settings/units/${index}/move`, { direction }).then((r) => r.data),
  removeUnit: (index) => client.delete(`/settings/units/${index}`).then((r) => r.data),
  addSite: (value) => client.post('/settings/sites', { value }).then((r) => r.data),
  updateSite: (index, value) => client.put(`/settings/sites/${index}`, { value }).then((r) => r.data),
  moveSite: (index, direction) => client.patch(`/settings/sites/${index}/move`, { direction }).then((r) => r.data),
  removeSite: (index) => client.delete(`/settings/sites/${index}`).then((r) => r.data),
  addColumn: (payload) => client.post('/settings/columns', payload).then((r) => r.data),
  updateColumn: (id, payload) => client.put(`/settings/columns/${id}`, payload).then((r) => r.data),
  moveColumn: (id, direction) => client.patch(`/settings/columns/${id}/move`, { direction }).then((r) => r.data),
  removeColumn: (id) => client.delete(`/settings/columns/${id}`).then((r) => r.data),
  // Whole left-to-right order in one call, for drag-and-drop reordering.
  // `moveColumn` above is still used by the keyboard/up-down controls.
  reorderColumns: (ids) => client.patch('/settings/columns/reorder', { ids }).then((r) => r.data),
};

// The module registry - the metadata that drives the sidebar, the generic
// tables/forms, and the Superadmin Field Manager.
export const moduleApi = {
  // Active modules, readable by every signed-in user (this is what the
  // sidebar renders from).
  list: () => client.get('/modules').then((r) => r.data),
  // Superadmin view: includes hidden modules and soft-deleted fields.
  listAll: () => client.get('/modules/all').then((r) => r.data),
  get: (key) => client.get(`/modules/${key}`).then((r) => r.data),
  create: (payload) => client.post('/modules', payload).then((r) => r.data),
  update: (key, payload) => client.put(`/modules/${key}`, payload).then((r) => r.data),
  reorder: (keys) => client.patch('/modules/reorder', { keys }).then((r) => r.data),
  // permanent=false hides the module and keeps its rows; true purges both.
  remove: (key, permanent = false) =>
    client.delete(`/modules/${key}`, { params: { permanent } }).then((r) => r.data),
  addField: (key, payload) => client.post(`/modules/${key}/fields`, payload).then((r) => r.data),
  updateField: (key, fieldId, payload) => client.put(`/modules/${key}/fields/${fieldId}`, payload).then((r) => r.data),
  reorderFields: (key, fieldIds) => client.patch(`/modules/${key}/fields/reorder`, { fieldIds }).then((r) => r.data),
  removeField: (key, fieldId, permanent = false) =>
    client.delete(`/modules/${key}/fields/${fieldId}`, { params: { permanent } }).then((r) => r.data),
  restoreField: (key, fieldId) => client.patch(`/modules/${key}/fields/${fieldId}/restore`).then((r) => r.data),
};

// Rows of a Superadmin-created custom module. One client for every custom tab,
// matching the single generic controller on the server.
export const recordApi = {
  list: (moduleKey, params) => client.get(`/records/${moduleKey}`, { params }).then((r) => r.data),
  get: (moduleKey, id) => client.get(`/records/${moduleKey}/${id}`).then((r) => r.data),
  create: (moduleKey, data) => client.post(`/records/${moduleKey}`, { data }).then((r) => r.data),
  update: (moduleKey, id, data) => client.put(`/records/${moduleKey}/${id}`, { data }).then((r) => r.data),
  remove: (moduleKey, id, permanent = false) =>
    client.delete(`/records/${moduleKey}/${id}`, { params: { permanent } }).then((r) => r.data),
  bulkRemove: (moduleKey, ids, permanent = false) =>
    client.post(`/records/${moduleKey}/bulk-delete`, { ids, permanent }).then((r) => r.data),
};

// The Superadmin Portal's own endpoints. Every one of these 403s for a
// non-superadmin, enforced server-side - the UI gate is convenience only.
export const superadminApi = {
  overview: () => client.get('/superadmin/overview').then((r) => r.data),
  moduleData: (moduleKey, params) => client.get(`/superadmin/data/${moduleKey}`, { params }).then((r) => r.data),
  updateRecordExtra: (moduleKey, id, extra) =>
    client.put(`/superadmin/data/${moduleKey}/${id}`, { extra }).then((r) => r.data),
  exportModuleData: (moduleKey) =>
    downloadFile(`/superadmin/data/${moduleKey}/export`, {}, `${moduleKey}-export.csv`),
  audit: (params) => client.get('/superadmin/audit', { params }).then((r) => r.data),
  recentChanges: (limit = 10) => client.get('/superadmin/audit/recent', { params: { limit } }).then((r) => r.data),
  security: () => client.get('/superadmin/security').then((r) => r.data),
  permissions: () => client.get('/superadmin/permissions').then((r) => r.data),
  updatePermissions: (role, denied) => client.put(`/superadmin/permissions/${role}`, { denied }).then((r) => r.data),
  backup: () => downloadFile('/superadmin/backup', {}, `rsa-backup-${new Date().toISOString().slice(0, 10)}.json`),
  users: () => client.get('/superadmin/users').then((r) => r.data),
  createUser: (payload) => client.post('/superadmin/users', payload).then((r) => r.data),
  updateUser: (id, payload) => client.put(`/superadmin/users/${id}`, payload).then((r) => r.data),
  removeUser: (id) => client.delete(`/superadmin/users/${id}`).then((r) => r.data),
  automation: () => client.get('/superadmin/automation').then((r) => r.data),
  automationResults: () => client.get('/superadmin/automation/results').then((r) => r.data),
  updateAutomation: (key, payload) => client.put(`/superadmin/automation/${key}`, payload).then((r) => r.data),
};

export const assistantApi = {
  chat: (messages) => client.post('/assistant/chat', { messages }).then((r) => r.data),
  // Superadmin action mode. `propose` never writes - it returns either a plain
  // reply or a description of a change awaiting confirmation. `execute` is the
  // only call that actually changes anything.
  proposeAction: (messages) => client.post('/assistant/action/propose', { messages }).then((r) => r.data),
  executeAction: (action, args) => client.post('/assistant/action/execute', { action, args }).then((r) => r.data),
};

export const workerApi = {
  list: (params) => client.get('/workers', { params }).then((r) => r.data),
  get: (id) => client.get(`/workers/${id}`).then((r) => r.data),
  create: (payload) => client.post('/workers', payload).then((r) => r.data),
  update: (id, payload) => client.put(`/workers/${id}`, payload).then((r) => r.data),
  remove: (id) => client.delete(`/workers/${id}`).then((r) => r.data),
};

export const labourApi = {
  createEntry: (payload) => client.post('/labour/entries', payload).then((r) => r.data),
  listEntries: (params) => client.get('/labour/entries', { params }).then((r) => r.data),
  removeEntry: (id) => client.delete(`/labour/entries/${id}`).then((r) => r.data),
  siteSheet: (params) => client.get('/labour/site-sheet', { params }).then((r) => r.data),
  consolidated: (params) => client.get('/labour/consolidated', { params }).then((r) => r.data),
};

export const voucherApi = {
  list: (params) => client.get('/vouchers', { params }).then((r) => r.data),
  get: (id) => client.get(`/vouchers/${id}`).then((r) => r.data),
  create: (payload) => client.post('/vouchers', payload).then((r) => r.data),
  remove: (id) => client.delete(`/vouchers/${id}`).then((r) => r.data),
};

export default client;
