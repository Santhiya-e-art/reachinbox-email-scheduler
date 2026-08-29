export interface User {
  id: string;
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface Sender {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

export interface ScheduledEmail {
  id: string;
  userId: string;
  senderId: string;
  campaignId?: string;
  recipient: string;
  subject: string;
  body: string;
  scheduledAt: string;
  status: 'scheduled' | 'processing' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  sentAt?: string | null;
  failedAt?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  sender?: {
    name: string;
    email: string;
  };
}

export interface SlackStatus {
  connected: boolean;
  teamId?: string | null;
  teamName?: string | null;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  source?: string;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
