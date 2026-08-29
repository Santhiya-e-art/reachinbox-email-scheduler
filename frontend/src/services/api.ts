import axios from 'axios';
import { User, Sender, ScheduledEmail, SlackStatus, PaginatedResponse } from '../types';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authApi = {
  getMe: async (): Promise<{ success: boolean; user: User }> => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  logout: async (): Promise<{ success: boolean }> => {
    const res = await api.post('/auth/logout');
    return res.data;
  },
  demoLogin: async (): Promise<{ success: boolean; user: User }> => {
    const res = await api.post('/auth/demo-login');
    return res.data;
  },
};

export const emailApi = {
  schedule: async (data: {
    subject: string;
    body: string;
    senderId: string;
    recipients: string[];
    startTime?: string;
    delayBetweenEmails?: number;
    hourlyLimit?: number;
  }) => {
    const res = await api.post('/emails/schedule', data);
    return res.data;
  },
  getScheduled: async (page = 1, limit = 20): Promise<PaginatedResponse<ScheduledEmail>> => {
    const res = await api.get(`/emails/scheduled?page=${page}&limit=${limit}`);
    return res.data;
  },
  getSent: async (page = 1, limit = 20): Promise<PaginatedResponse<ScheduledEmail>> => {
    const res = await api.get(`/emails/sent?page=${page}&limit=${limit}`);
    return res.data;
  },
  search: async (q: string, status?: string, page = 1, limit = 20): Promise<PaginatedResponse<ScheduledEmail>> => {
    const res = await api.get(`/emails/search?q=${encodeURIComponent(q)}&status=${status || ''}&page=${page}&limit=${limit}`);
    return res.data;
  },
  cancel: async (id: string) => {
    const res = await api.post(`/emails/${id}/cancel`);
    return res.data;
  },
  reindex: async () => {
    const res = await api.post('/emails/reindex');
    return res.data;
  },
};

export const senderApi = {
  getAll: async (): Promise<{ success: boolean; senders: Sender[] }> => {
    const res = await api.get('/senders');
    return res.data;
  },
  create: async (data: { name: string; email: string; smtpUser?: string; smtpPassword?: string }) => {
    const res = await api.post('/senders', data);
    return res.data;
  },
};

export const slackApi = {
  getStatus: async (): Promise<SlackStatus> => {
    const res = await api.get('/slack/status');
    return res.data;
  },
  disconnect: async () => {
    const res = await api.post('/slack/disconnect');
    return res.data;
  },
};

export default api;
