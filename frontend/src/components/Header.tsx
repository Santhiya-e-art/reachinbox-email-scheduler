import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, ExternalLink, Slack, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { slackApi } from '../services/api';

export const Header: React.FC<{ onOpenCompose: () => void }> = ({ onOpenCompose }) => {
  const { user, logout, slackStatus, refreshSlackStatus } = useAuth();

  const handleDisconnectSlack = async () => {
    try {
      await slackApi.disconnect();
      toast.success('Slack disconnected');
      refreshSlackStatus();
    } catch (err) {
      toast.error('Failed to disconnect Slack');
    }
  };

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-md">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight">ReachInbox</span>
            <span className="ml-2 text-xs font-semibold px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-full border border-blue-500/30">
              Email Scheduler
            </span>
          </div>
        </div>

        {/* Actions & Profile */}
        <div className="flex items-center space-x-4">
          {/* Slack Connection Badge */}
          {slackStatus?.connected ? (
            <div className="flex items-center space-x-2 bg-emerald-500/10 text-emerald-400 text-xs px-3 py-1.5 rounded-full border border-emerald-500/20">
              <Slack className="w-3.5 h-3.5" />
              <span>Slack: {slackStatus.teamName || 'Connected'}</span>
              <button
                onClick={handleDisconnectSlack}
                className="text-xs text-gray-400 hover:text-red-400 ml-1 underline"
                title="Disconnect Slack"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <a
              href="/api/slack/connect"
              className="flex items-center space-x-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-full border border-slate-700 transition-colors"
            >
              <Slack className="w-3.5 h-3.5 text-emerald-400" />
              <span>Connect Slack</span>
            </a>
          )}

          {/* Bull Board Link */}
          <a
            href="/admin/queues"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-1 text-xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800 transition-colors"
            title="Open Live BullMQ Dashboard"
          >
            <span>Live Queues</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          {/* User Info */}
          {user && (
            <div className="flex items-center space-x-3 pl-2 border-l border-slate-800">
              <img
                src={user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=2563eb&color=fff`}
                alt={user.name}
                className="w-8 h-8 rounded-full border border-slate-700"
              />
              <div className="hidden sm:block text-left">
                <div className="text-xs font-medium text-slate-200">{user.name}</div>
                <div className="text-[10px] text-slate-400 max-w-[140px] truncate">{user.email}</div>
              </div>
              <button
                onClick={logout}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
