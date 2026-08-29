import React, { useState, useEffect } from 'react';
import { X, Plus, Mail, Server } from 'lucide-react';
import toast from 'react-hot-toast';
import { senderApi } from '../services/api';
import { Sender } from '../types';

interface SendersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SendersModal: React.FC<SendersModalProps> = ({ isOpen, onClose }) => {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSenders();
    }
  }, [isOpen]);

  const loadSenders = async () => {
    setLoading(true);
    try {
      const data = await senderApi.getAll();
      setSenders(data.senders);
    } catch (err) {
      toast.error('Failed to fetch senders');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) {
      toast.error('Name and email are required');
      return;
    }

    setCreating(true);
    try {
      await senderApi.create({ name, email, smtpUser, smtpPassword });
      toast.success('New sender added!');
      setName('');
      setEmail('');
      setSmtpUser('');
      setSmtpPassword('');
      loadSenders();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add sender');
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Server className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold">Manage Ethereal Senders</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Add Sender Form */}
          <form onSubmit={handleCreateSender} className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-3">
            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-blue-600" /> Add New Ethereal Sender
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Sender Name</label>
                <input
                  type="text"
                  placeholder="Sales Team"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Sender Email</label>
                <input
                  type="email"
                  placeholder="sales@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow-sm transition-colors"
            >
              {creating ? 'Adding Sender...' : 'Save Sender'}
            </button>
          </form>

          {/* Active Senders List */}
          <div>
            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Active Senders</h3>
            {loading ? (
              <div className="text-center py-4 text-xs text-gray-500">Loading senders...</div>
            ) : senders.length === 0 ? (
              <div className="text-center py-4 text-xs text-gray-500">No senders found</div>
            ) : (
              <div className="space-y-2">
                {senders.map((s) => (
                  <div key={s.id} className="p-3 bg-white border border-gray-200 rounded-xl flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-900">{s.name}</div>
                        <div className="text-[11px] text-gray-500">{s.email}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-200">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
