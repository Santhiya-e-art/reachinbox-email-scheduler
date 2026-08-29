import React, { useState, useEffect } from 'react';
import { X, Upload, CheckCircle, AlertCircle, Clock, Shield, Mail, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import { emailApi, senderApi } from '../services/api';
import { Sender } from '../types';

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [senderId, setSenderId] = useState('');
  const [senders, setSenders] = useState<Sender[]>([]);
  const [rawFileContent, setRawFileContent] = useState('');
  const [manualRecipients, setManualRecipients] = useState('');
  const [detectedEmails, setDetectedEmails] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('');
  const [delayBetweenEmailsSec, setDelayBetweenEmailsSec] = useState<number>(2);
  const [hourlyLimit, setHourlyLimit] = useState<number>(200);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSenders();
      // Set default start time to current local datetime format for input[type="datetime-local"]
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      setStartTime(now.toISOString().slice(0, 16));
    }
  }, [isOpen]);

  const loadSenders = async () => {
    try {
      const data = await senderApi.getAll();
      setSenders(data.senders);
      if (data.senders.length > 0) {
        setSenderId(data.senders[0].id);
      }
    } catch (err) {
      toast.error('Failed to load senders');
    }
  };

  // Re-parse emails whenever file content or manual recipients change
  useEffect(() => {
    const combined = `${rawFileContent}\n${manualRecipients}`;
    const lines = combined.split(/\r?\n/);
    const emailsSet = new Set<string>();

    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

    for (const line of lines) {
      const matches = line.match(emailRegex);
      if (matches) {
        matches.forEach((e) => emailsSet.add(e.toLowerCase()));
      }
    }

    setDetectedEmails(Array.from(emailsSet));
  }, [rawFileContent, manualRecipients]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setRawFileContent(text);
      toast.success(`File "${file.name}" uploaded successfully`);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subject.trim()) {
      toast.error('Please enter email subject');
      return;
    }
    if (!body.trim()) {
      toast.error('Please enter email body');
      return;
    }
    if (!senderId) {
      toast.error('Please select a sender');
      return;
    }
    if (detectedEmails.length === 0) {
      toast.error('Please upload a file or enter at least one recipient email');
      return;
    }

    setSubmitting(true);

    try {
      const result = await emailApi.schedule({
        subject,
        body,
        senderId,
        recipients: detectedEmails,
        startTime: startTime ? new Date(startTime).toISOString() : undefined,
        delayBetweenEmails: delayBetweenEmailsSec * 1000,
        hourlyLimit,
      });

      if (result.success) {
        toast.success(`Successfully scheduled ${result.scheduledCount} emails!`);
        onSuccess();
        onClose();
        resetForm();
      } else {
        toast.error(result.message || 'Failed to schedule emails');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error scheduling emails');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubject('');
    setBody('');
    setRawFileContent('');
    setManualRecipients('');
    setDetectedEmails([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Mail className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold">Compose & Schedule Campaign</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Sender Selection */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Select Email Sender
            </label>
            <select
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
            >
              {senders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Subject Line
            </label>
            <input
              type="text"
              placeholder="Welcome to our platform!"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              required
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Email Content
            </label>
            <textarea
              rows={4}
              placeholder="Hi there, thank you for signing up..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y"
              required
            />
          </div>

          {/* Lead CSV/TXT Upload & Manual Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
              Recipients (Upload CSV / TXT or paste emails)
            </label>

            <div className="flex items-center justify-center w-full">
              <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-gray-50 hover:bg-blue-50/50 hover:border-blue-400 transition-all">
                <div className="flex flex-col items-center justify-center pt-2 pb-2">
                  <Upload className="w-6 h-6 mb-1 text-gray-400" />
                  <p className="text-xs text-gray-500 font-medium">Click or drag CSV / TXT file here</p>
                </div>
                <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <textarea
              rows={2}
              placeholder="Or paste comma/line separated emails (e.g. john@example.com, jane@example.com)"
              value={manualRecipients}
              onChange={(e) => setManualRecipients(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
            />

            {/* Email Count Badge */}
            {detectedEmails.length > 0 ? (
              <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>{detectedEmails.length} unique email addresses detected</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span>No recipient email addresses detected yet</span>
              </div>
            )}
          </div>

          {/* Schedule Settings Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
            {/* Start Time */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" /> Start Time
              </label>
              <input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Delay */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-blue-600" /> Delay (sec)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={delayBetweenEmailsSec}
                onChange={(e) => setDelayBetweenEmailsSec(parseInt(e.target.value, 10) || 0)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Hourly Limit */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-600" /> Hourly Limit
              </label>
              <input
                type="number"
                min="1"
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(parseInt(e.target.value, 10) || 200)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg shadow-sm disabled:opacity-50 transition-colors flex items-center space-x-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Scheduling...</span>
                </>
              ) : (
                <span>Schedule Emails</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
