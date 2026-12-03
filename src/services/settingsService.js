import api from './api.js';

export const fetchWorkspaceSettings = (config) => api.get('/settings', config);

export const updateBranchSettings = (payload) => api.patch('/settings/branch', payload);

export const updateOrganizationSettings = (payload) => api.patch('/settings/organization', payload);
