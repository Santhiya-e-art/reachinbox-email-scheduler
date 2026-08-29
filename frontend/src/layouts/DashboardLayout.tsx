import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Header } from '../components/Header';
import { ComposeModal } from '../components/ComposeModal';
import { SendersModal } from '../components/SendersModal';
import { Mail, Send, Plus, Server } from 'lucide-react';

export const DashboardLayout: React.FC = () => {
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isSendersOpen, setIsSendersOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <Header onOpenCompose={() => setIsComposeOpen(true)} />

      {/* Navigation Sub-header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <nav className="flex space-x-6 h-full">
            <NavLink
              to="/dashboard/scheduled"
              className={({ isActive }) =>
                `flex items-center space-x-2 text-xs font-semibold h-full border-b-2 px-1 transition-colors ${
                  isActive
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
                }`
              }
            >
              <Mail className="w-4 h-4" />
              <span>Scheduled Emails</span>
            </NavLink>

            <NavLink
              to="/dashboard/sent"
              className={({ isActive }) =>
                `flex items-center space-x-2 text-xs font-semibold h-full border-b-2 px-1 transition-colors ${
                  isActive
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
                }`
              }
            >
              <Send className="w-4 h-4" />
              <span>Sent Emails</span>
            </NavLink>
          </nav>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsSendersOpen(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <Server className="w-3.5 h-3.5 text-gray-500" />
              <span>Senders</span>
            </button>

            <button
              onClick={() => setIsComposeOpen(true)}
              className="flex items-center space-x-2 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Compose New Email</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet context={{ onOpenCompose: () => setIsComposeOpen(true) }} />
      </main>

      {/* Modals */}
      <ComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSuccess={() => {
          // Trigger refresh event if listening
          window.dispatchEvent(new Event('refresh-emails'));
        }}
      />

      <SendersModal
        isOpen={isSendersOpen}
        onClose={() => setIsSendersOpen(false)}
      />
    </div>
  );
};
