import React, { useState, useEffect } from 'react';
import { Search, Clock, Ban, RefreshCw, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { emailApi } from '../services/api';
import { ScheduledEmail } from '../types';
import { SkeletonTable } from '../components/SkeletonTable';
import { EmptyState } from '../components/EmptyState';

export const ScheduledPage: React.FC<{ onOpenCompose: () => void }> = ({ onOpenCompose }) => {
  const [emails, setEmails] = useState<ScheduledEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchScheduled = async () => {
    setLoading(true);
    try {
      if (searchQuery.trim()) {
        const res = await emailApi.search(searchQuery, 'scheduled', page);
        setEmails(res.data);
        setTotalPages(res.pagination.totalPages || 1);
      } else {
        const res = await emailApi.getScheduled(page);
        setEmails(res.data);
        setTotalPages(res.pagination.totalPages || 1);
      }
    } catch (err) {
      toast.error('Failed to fetch scheduled emails');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchScheduled();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, page]);

  const handleCancel = async (id: string) => {
    try {
      await emailApi.cancel(id);
      toast.success('Email cancelled');
      fetchScheduled();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to cancel email');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Scheduled Emails</h1>
          <p className="text-xs text-gray-500">View and manage pending emails scheduled for queue delivery</p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Elasticsearch Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search via Elasticsearch..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs w-64 focus:ring-2 focus:ring-blue-500 outline-none shadow-sm"
            />
          </div>

          <button
            onClick={fetchScheduled}
            className="p-2 text-gray-500 hover:text-gray-900 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <SkeletonTable rows={5} />
      ) : emails.length === 0 ? (
        <EmptyState
          title="No Scheduled Emails"
          description="You don't have any pending scheduled emails in the queue."
          actionText="Schedule New Campaign"
          onAction={onOpenCompose}
          icon={Mail}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 text-gray-600 uppercase tracking-wider font-semibold border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3.5">Recipient</th>
                  <th className="px-6 py-3.5">Subject</th>
                  <th className="px-6 py-3.5">Scheduled Time</th>
                  <th className="px-6 py-3.5">Sender</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                {emails.map((email) => (
                  <tr key={email.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="px-6 py-4 font-semibold text-gray-900">{email.recipient}</td>
                    <td className="px-6 py-4 max-w-xs truncate">{email.subject}</td>
                    <td className="px-6 py-4 text-gray-500 flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      <span>{new Date(email.scheduledAt).toLocaleString()}</span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{email.sender?.email || 'Default Sender'}</td>
                    <td className="px-6 py-4">
                      {email.status === 'scheduled' && (
                        <span className="px-2.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-700 rounded-full border border-amber-200">
                          Scheduled
                        </span>
                      )}
                      {email.status === 'processing' && (
                        <span className="px-2.5 py-1 text-[11px] font-semibold bg-blue-50 text-blue-700 rounded-full border border-blue-200 animate-pulse">
                          Processing
                        </span>
                      )}
                      {email.status === 'cancelled' && (
                        <span className="px-2.5 py-1 text-[11px] font-semibold bg-gray-100 text-gray-600 rounded-full border border-gray-200">
                          Cancelled
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {email.status === 'scheduled' && (
                        <button
                          onClick={() => handleCancel(email.id)}
                          className="inline-flex items-center space-x-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 px-2.5 py-1 rounded-lg transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-3 border-t border-gray-100 flex items-center justify-between bg-gray-50 text-xs">
              <span className="text-gray-500">Page {page} of {totalPages}</span>
              <div className="space-x-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="px-3 py-1 bg-white border border-gray-200 rounded-lg disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="px-3 py-1 bg-white border border-gray-200 rounded-lg disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
