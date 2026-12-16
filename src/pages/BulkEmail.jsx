import { useEffect, useState } from 'react';
import {
  Search, Mail, Filter, Send, RefreshCw, AlertCircle, CheckCircle, Users, XCircle,
  Lock, Plus, X, FlaskConical, Clock, History, ChevronDown, ChevronUp, RotateCcw, Copy, Check
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parseCustomEmails = (rawInput) => {
  const tokens = String(rawInput || '')
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const email of tokens) {
    if (!EMAIL_REGEX.test(email)) {
      invalid.push(email);
    } else if (!seen.has(email)) {
      seen.add(email);
      valid.push(email);
    }
  }
  return { valid, invalid };
};

const BulkEmail = () => {
  const { user } = useAuth();
  const hasPrivilege = (priv) => {
    if (user?.role === 'super admin') return true;
    return user?.privileges?.includes(priv);
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [clients, setClients] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [showAdmins, setShowAdmins] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [customEmailInput, setCustomEmailInput] = useState('');
  const [customEmails, setCustomEmails] = useState([]);
  const [testEmail, setTestEmail] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [activeJob, setActiveJob] = useState(null);
  const [jobHistory, setJobHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [jobDetailsMap, setJobDetailsMap] = useState({});
  const [loadingDetailId, setLoadingDetailId] = useState(null);
  const [detailTab, setDetailTab] = useState('sent');
  const [retryingJobId, setRetryingJobId] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  const baseUrl = import.meta.env.VITE_BASE_URL;
  const getToken = () => JSON.parse(localStorage.getItem("accessToken"));

  const fetchClients = async () => {
    setIsLoading(true);
    const token = getToken();
    try {
      const response = await axios.get(`${baseUrl}/users/clients`, {
        params: { status: statusFilter, search: searchTerm },
        headers: { Authorization: `Bearer ${token}` }
      });
      setClients(response.data.users || []);
    } catch (error) {
      console.error('Error fetching clients:', error);
      setMessage({ type: 'error', text: 'Failed to fetch clients' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAdmins = async () => {
    const token = getToken();
    try {
      const response = await axios.get(`${baseUrl}/users/admin`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAdmins(response.data.users || []);
    } catch (error) {
      console.error('Error fetching admins:', error);
    }
  };

  const fetchJobHistory = async (resumeActive = false) => {
    setIsLoadingHistory(true);
    const token = getToken();
    try {
      const response = await axios.get(`${baseUrl}/users/bulk-email/jobs`, {
        params: { limit: 15 },
        headers: { Authorization: `Bearer ${token}` }
      });
      const jobs = response.data?.jobs || [];
      setJobHistory(jobs);
      if (resumeActive) {
        const running = jobs.find((j) => j.status === 'queued' || j.status === 'in_progress');
        if (running) {
          setActiveJob(running);
        }
      }
    } catch (error) {
      console.error('Error fetching bulk email history:', error);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
    fetchJobHistory(true);
  }, []);

  useEffect(() => {
    fetchClients();
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    if (!activeJob?._id) return;
    if (activeJob.status !== 'queued' && activeJob.status !== 'in_progress') return;

    const jobId = activeJob._id;
    let cancelled = false;

    const pollJob = async () => {
      try {
        const token = getToken();
        const res = await axios.get(`${baseUrl}/users/bulk-email/jobs/${jobId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const job = res.data?.job;
        if (!job || cancelled) return;

        setActiveJob(job);
        setJobDetailsMap((prev) => ({ ...prev, [job._id]: job }));

        if (job.status !== 'queued' && job.status !== 'in_progress') {
          fetchJobHistory(false);
          if (job.status === 'completed') {
            toast.success(`Bulk email completed: ${job.sentCount} of ${job.totalCount} delivered.`);
            setMessage({ type: 'success', text: `Bulk email delivered to all ${job.sentCount} recipients.` });
          } else if (job.status === 'partial') {
            toast.warning(`Bulk email finished: ${job.sentCount} sent, ${job.failedCount} failed.`);
            setMessage({
              type: 'error',
              text: `Bulk email partially delivered: ${job.sentCount} sent, ${job.failedCount} failed. Check history below to inspect or retry failed recipients.`
            });
          } else {
            toast.error(`Bulk email failed for all ${job.failedCount || job.totalCount} recipients.`);
            setMessage({
              type: 'error',
              text: `Bulk email failed (${job.failedCount || job.totalCount} failed). Check history below for details.`
            });
          }
        }
      } catch (err) {
        console.error('Error polling bulk email job:', err);
      }
    };

    const interval = setInterval(pollJob, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeJob?._id, activeJob?.status]);

  const handleSelectAllClients = (e) => {
    if (e.target.checked) {
      const clientEmails = clients.map(u => u.email);
      setSelectedEmails(prev => [...new Set([...prev, ...clientEmails])]);
    } else {
      const clientEmails = clients.map(u => u.email);
      setSelectedEmails(prev => prev.filter(email => !clientEmails.includes(email)));
    }
  };

  const handleSelectAllAdmins = (e) => {
    if (e.target.checked) {
      const adminEmails = admins.map(a => a.email);
      setSelectedEmails(prev => [...new Set([...prev, ...adminEmails])]);
    } else {
      const adminEmails = admins.map(a => a.email);
      setSelectedEmails(prev => prev.filter(email => !adminEmails.includes(email)));
    }
  };

  const handleSelectEmail = (email) => {
    if (selectedEmails.includes(email)) {
      setSelectedEmails(selectedEmails.filter(e => e !== email));
    } else {
      setSelectedEmails([...selectedEmails, email]);
    }
  };

  const handleAddCustomEmail = () => {
    if (!customEmailInput.trim()) return;
    const { valid, invalid } = parseCustomEmails(customEmailInput);

    if (invalid.length > 0) {
      toast.error(`Invalid email address${invalid.length > 1 ? 'es' : ''}: ${invalid.join(', ')}`);
      return;
    }

    if (valid.length === 0) return;

    const existingLower = new Set(customEmails.map(e => e.toLowerCase()));
    const newlyAdded = valid.filter(e => !existingLower.has(e));

    if (newlyAdded.length > 0) {
      setCustomEmails(prev => [...prev, ...newlyAdded]);
    }
    setSelectedEmails(prev => {
      const selectedLower = new Set(prev.map(e => e.toLowerCase()));
      const additions = valid.filter(e => !selectedLower.has(e));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });

    setCustomEmailInput('');
    if (newlyAdded.length === 0) {
      toast.info('Email address is already in the custom recipient list.');
    }
  };

  const handleRemoveCustomEmail = (emailToRemove) => {
    const lowerTarget = emailToRemove.toLowerCase();
    setCustomEmails(prev => prev.filter(e => e.toLowerCase() !== lowerTarget));
    setSelectedEmails(prev => prev.filter(e => e.toLowerCase() !== lowerTarget));
  };

  const handleSendTestEmail = async () => {
    if (!hasPrivilege('Application Officer') && !hasPrivilege('Certificate Officer')) {
      toast.error('You do not have permission to send bulk emails');
      return;
    }

    const trimmedTestEmail = testEmail.trim().toLowerCase();
    if (!trimmedTestEmail || !EMAIL_REGEX.test(trimmedTestEmail)) {
      toast.error('Please enter a valid test email address.');
      return;
    }

    if (!subject.trim() || !content.trim()) {
      toast.error('Please enter both Subject Line and Message Body before sending a test email.');
      return;
    }

    setIsSendingTest(true);
    setMessage({ type: '', text: '' });
    const token = getToken();
    try {
      const res = await axios.post(`${baseUrl}/users/bulk-email`, {
        emails: [trimmedTestEmail],
        subject,
        content
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data?.job) {
        setJobDetailsMap((prev) => ({ ...prev, [res.data.job._id]: res.data.job }));
        fetchJobHistory(false);
      }
      toast.success(`Test email sent to ${trimmedTestEmail}`);
      setMessage({ type: 'success', text: `Test email successfully sent to ${trimmedTestEmail}` });
    } catch (error) {
      console.error('Error sending test email:', error);
      if (error.response?.data?.job) {
        setJobDetailsMap((prev) => ({ ...prev, [error.response.data.job._id]: error.response.data.job }));
        fetchJobHistory(false);
      }
      const errMsg = error.response?.data?.message || 'Failed to send test email';
      toast.error(errMsg);
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();

    let finalEmails = [...selectedEmails];
    if (customEmailInput.trim()) {
      const { valid, invalid } = parseCustomEmails(customEmailInput);
      if (invalid.length > 0) {
        setMessage({ type: 'error', text: `Invalid custom email address: ${invalid.join(', ')}` });
        toast.error(`Invalid email address: ${invalid.join(', ')}`);
        return;
      }
      if (valid.length > 0) {
        const existingLower = new Set(finalEmails.map(item => item.toLowerCase()));
        valid.forEach(item => {
          if (!existingLower.has(item)) finalEmails.push(item);
        });
      }
    }

    if (finalEmails.length === 0) {
      setMessage({ type: 'error', text: 'Please select or enter at least one recipient email' });
      return;
    }
    if (!subject || !content) {
      setMessage({ type: 'error', text: 'Subject and content are required' });
      return;
    }

    setIsSending(true);
    setMessage({ type: '', text: '' });
    const token = getToken();
    try {
      const res = await axios.post(`${baseUrl}/users/bulk-email`, {
        emails: finalEmails,
        subject,
        content
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const job = res.data?.job;
      if (job) {
        setActiveJob(job);
        setJobDetailsMap((prev) => ({ ...prev, [job._id]: job }));
      }
      fetchJobHistory(false);

      if (res.status === 202 || res.data?.async) {
        toast.success(res.data?.message || `Queued bulk email to ${finalEmails.length} recipients`);
        setMessage({
          type: 'success',
          text: res.data?.message || `Queued bulk email to ${finalEmails.length} recipients. Delivery runs safely in the background.`
        });
      } else if (res.data?.status === 'partial') {
        toast.warning(res.data?.message);
        setMessage({ type: 'error', text: res.data?.message });
      } else {
        toast.success(res.data?.message || `Email sent to ${finalEmails.length} recipient${finalEmails.length === 1 ? '' : 's'}`);
        setMessage({ type: 'success', text: res.data?.message || `Email successfully sent to ${finalEmails.length} recipient${finalEmails.length === 1 ? '' : 's'}` });
      }

      setSubject('');
      setContent('');
      setCustomEmailInput('');
      setCustomEmails([]);
      setSelectedEmails([]);
    } catch (error) {
      console.error('Error sending bulk email:', error);
      if (error.response?.data?.job) {
        const failedJob = error.response.data.job;
        setActiveJob(failedJob);
        setJobDetailsMap((prev) => ({ ...prev, [failedJob._id]: failedJob }));
        fetchJobHistory(false);
      }
      const errMsg = error.response?.data?.message || 'Failed to send bulk email';
      toast.error(errMsg);
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setIsSending(false);
    }
  };

  const fetchJobDetail = async (jobId) => {
    setLoadingDetailId(jobId);
    const token = getToken();
    try {
      const res = await axios.get(`${baseUrl}/users/bulk-email/jobs/${jobId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data?.job) {
        setJobDetailsMap((prev) => ({ ...prev, [jobId]: res.data.job }));
      }
    } catch (error) {
      console.error('Error fetching job details:', error);
      toast.error('Failed to load recipient delivery details');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleToggleJobDetails = async (job, preferredTab) => {
    if (expandedJobId === job._id && !preferredTab) {
      setExpandedJobId(null);
      return;
    }
    setExpandedJobId(job._id);
    setDetailTab(preferredTab || (job.failedCount > 0 ? 'failed' : 'sent'));
    const isRunning = job.status === 'queued' || job.status === 'in_progress';
    if (!jobDetailsMap[job._id] || isRunning) {
      await fetchJobDetail(job._id);
    }
  };

  const handleRetryFailed = async (jobId) => {
    if (!hasPrivilege('Application Officer') && !hasPrivilege('Certificate Officer')) {
      toast.error('You do not have permission to send bulk emails');
      return;
    }

    setRetryingJobId(jobId);
    const token = getToken();
    try {
      const res = await axios.post(
        `${baseUrl}/users/bulk-email/jobs/${jobId}/retry`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const retryJob = res.data?.job;
      if (retryJob) {
        setActiveJob(retryJob);
        setJobDetailsMap((prev) => ({ ...prev, [retryJob._id]: retryJob }));
      }
      fetchJobHistory(false);
      toast.success(res.data?.message || 'Retry job started');
      setMessage({ type: 'success', text: res.data?.message || 'Retry job started' });
    } catch (error) {
      console.error('Error retrying bulk email job:', error);
      if (error.response?.data?.job) {
        const failedJob = error.response.data.job;
        setActiveJob(failedJob);
        setJobDetailsMap((prev) => ({ ...prev, [failedJob._id]: failedJob }));
        fetchJobHistory(false);
      }
      const errMsg = error.response?.data?.message || 'Failed to retry failed recipients';
      toast.error(errMsg);
    } finally {
      setRetryingJobId(null);
    }
  };

  const handleCopyEmails = async (emailsList, key) => {
    if (!emailsList || emailsList.length === 0) return;
    try {
      await navigator.clipboard.writeText(emailsList.join(', '));
      setCopiedKey(key);
      toast.success(`Copied ${emailsList.length} email address${emailsList.length === 1 ? '' : 'es'}`);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'partial':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatStatusLabel = (status) => {
    switch (status) {
      case 'in_progress':
        return 'Sending';
      case 'completed':
        return 'Completed';
      case 'partial':
        return 'Partial';
      case 'failed':
        return 'Failed';
      default:
        return 'Queued';
    }
  };

  return (
    <div className="p-4 lg:p-8 pt-20 lg:pt-8">
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Bulk Email</h1>
        <p className="text-gray-600 mt-1">Send custom emails to filtered clients based on certificate or payment status</p>
      </div>

      {message.text && (
        <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
          message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span className="font-medium">{message.text}</span>
          <button onClick={() => setMessage({ type: '', text: '' })} className="ml-auto">
            <XCircle className="w-5 h-5 opacity-50 hover:opacity-100" />
          </button>
        </div>
      )}

      {/* Live Delivery Progress Banner */}
      {activeJob && (
        <div className="mb-6 bg-white rounded-xl shadow-sm border border-gray-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {(activeJob.status === 'queued' || activeJob.status === 'in_progress') ? (
                <RefreshCw className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
              ) : activeJob.status === 'completed' ? (
                <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 truncate">
                  {activeJob.subject}
                </h3>
                <p className="text-xs text-gray-500">
                  {activeJob.status === 'queued' || activeJob.status === 'in_progress'
                    ? 'Sending paced at ~2 seconds per recipient to stay within Microsoft 365 limits. Safe to refresh or leave this page.'
                    : 'Delivery run finished.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadge(activeJob.status)}`}>
                {formatStatusLabel(activeJob.status)}
              </span>
              {activeJob.failedCount > 0 && activeJob.status !== 'queued' && activeJob.status !== 'in_progress' && (
                <button
                  type="button"
                  onClick={() => handleRetryFailed(activeJob._id)}
                  disabled={retryingJobId === activeJob._id}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${retryingJobId === activeJob._id ? 'animate-spin' : ''}`} />
                  Retry Failed ({activeJob.failedCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => handleToggleJobDetails(activeJob, activeJob.failedCount > 0 ? 'failed' : 'sent')}
                className="px-3 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                View Sent &amp; Failed
              </button>
              {activeJob.status !== 'queued' && activeJob.status !== 'in_progress' && (
                <button
                  type="button"
                  onClick={() => setActiveJob(null)}
                  className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
                  title="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden mb-3">
            <div
              className={`h-full transition-all duration-300 ${
                activeJob.status === 'failed'
                  ? 'bg-red-500'
                  : activeJob.status === 'partial'
                    ? 'bg-amber-500'
                    : 'bg-[#00853b]'
              }`}
              style={{
                width: `${activeJob.totalCount > 0 ? Math.round((activeJob.processedCount / activeJob.totalCount) * 100) : 0}%`
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="text-gray-600">
              Processed: <strong className="text-gray-900">{activeJob.processedCount || 0} / {activeJob.totalCount || 0}</strong>
            </span>
            <span className="text-green-700">
              Sent: <strong>{activeJob.sentCount || 0}</strong>
            </span>
            <span className="text-red-600">
              Failed: <strong>{activeJob.failedCount || 0}</strong>
            </span>
            <span className="text-gray-500">
              Remaining: <strong>{Math.max(0, (activeJob.totalCount || 0) - (activeJob.processedCount || 0))}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recipients Selection */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#00853b]" />
              Filter Recipients
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Client Status</label>
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    className="pl-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All Clients</option>
                    <optgroup label="Certificate Status">
                      <option value="Active">Active Certificate</option>
                      <option value="Expiring Soon">Expiring Soon</option>
                      <option value="Expired">Expired Certificate</option>
                    </optgroup>
                    <optgroup label="Invoice & Payment">
                      <option value="AwaitingProofOfPayment">Invoice Sent (No Proof of Payment)</option>
                    </optgroup>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Search Name</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search company name..."
                    className="pl-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-700">Clients ({clients.filter(c => selectedEmails.includes(c.email)).length}/{clients.length})</span>
                  <div className="flex items-center gap-3">
                    {selectedEmails.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEmails([]);
                          setCustomEmails([]);
                        }}
                        className="text-xs text-red-600 hover:text-red-700 underline font-medium cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                    <label className="flex items-center gap-2 text-sm text-[#00853b] cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={clients.length > 0 && clients.every(c => selectedEmails.includes(c.email))}
                        onChange={handleSelectAllClients}
                        className="rounded border-gray-300 text-[#00853b] focus:ring-[#00853b]"
                      />
                      Select All Clients
                    </label>
                  </div>
                </div>

                <div className="max-h-[250px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="w-6 h-6 text-[#00853b] animate-spin" />
                    </div>
                  ) : clients.length > 0 ? (
                    clients.map((client) => (
                      <label
                        key={client.registrationNo}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border transition-all cursor-pointer ${
                          selectedEmails.includes(client.email)
                            ? 'bg-[#00853b]/5 border-[#00853b]/20 shadow-sm'
                            : 'bg-white border-gray-100 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedEmails.includes(client.email)}
                          onChange={() => handleSelectEmail(client.email)}
                          className="mt-1 rounded border-gray-300 text-[#00853b] focus:ring-[#00853b]"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{client.companyName}</p>
                          <p className="text-xs text-gray-500 truncate">{client.email}</p>
                        </div>
                      </label>
                    ))
                  ) : (
                    <p className="text-center py-8 text-sm text-gray-500">No clients found matching filters</p>
                  )}
                </div>
              </div>

              {/* Custom Recipients Section */}
              <div className="pt-4 border-t border-gray-100 mt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-medium text-gray-700">
                    Add Custom Email(s)
                  </label>
                  {customEmails.length > 0 && (
                    <span className="text-xs font-semibold text-[#00853b]">
                      {customEmails.length} added
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="name@example.com (comma-separated for multiple)"
                    value={customEmailInput}
                    onChange={(e) => setCustomEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomEmail();
                      }
                    }}
                    className="flex-1 min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomEmail}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#00853b] text-white text-sm font-medium hover:bg-green-700 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                {customEmails.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5 max-h-28 overflow-y-auto">
                    {customEmails.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#00853b]/10 text-[#00853b] border border-[#00853b]/20 text-xs font-medium"
                      >
                        <span className="truncate max-w-[190px]">{email}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomEmail(email)}
                          className="hover:text-red-600 cursor-pointer"
                          title="Remove recipient"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Admins Section */}
              <div className="pt-4 border-t border-gray-100 mt-4">
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer font-medium mb-3">
                  <input
                    type="checkbox"
                    checked={showAdmins}
                    onChange={(e) => setShowAdmins(e.target.checked)}
                    className="rounded border-gray-300 text-[#00853b] focus:ring-[#00853b]"
                  />
                  Show Admin List
                </label>

                {showAdmins && (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-gray-700">Admins ({admins.filter(a => selectedEmails.includes(a.email)).length}/{admins.length})</span>
                      <label className="flex items-center gap-2 text-sm text-[#00853b] cursor-pointer font-medium">
                        <input
                          type="checkbox"
                          checked={admins.length > 0 && admins.every(a => selectedEmails.includes(a.email))}
                          onChange={handleSelectAllAdmins}
                          className="rounded border-gray-300 text-[#00853b] focus:ring-[#00853b]"
                        />
                        Select All Admins
                      </label>
                    </div>

                    <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                      {admins.length > 0 ? (
                        admins.map((admin) => (
                          <label
                            key={admin._id || admin.email}
                            className={`flex items-start gap-3 p-2.5 rounded-lg border transition-all cursor-pointer ${
                              selectedEmails.includes(admin.email)
                                ? 'bg-[#00853b]/5 border-[#00853b]/20 shadow-sm'
                                : 'bg-white border-gray-100 hover:border-gray-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedEmails.includes(admin.email)}
                              onChange={() => handleSelectEmail(admin.email)}
                              className="mt-1 rounded border-gray-300 text-[#00853b] focus:ring-[#00853b]"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">{admin.fullName || admin.companyName || 'Admin'}</p>
                              <p className="text-xs text-gray-500 truncate">{admin.email}</p>
                            </div>
                          </label>
                        ))
                      ) : (
                        <p className="text-center py-4 text-sm text-gray-500">No admins found</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Email Composer */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSendEmail} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col h-full">
            <div className="p-6 border-b border-gray-100 bg-gray-50/50">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-[#00853b]" />
                Compose Message
              </h3>
            </div>

            <div className="p-6 space-y-4 flex-grow">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Subject Line</label>
                <input
                  type="text"
                  placeholder="Enter email subject..."
                  required
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <div className="flex-grow flex flex-col min-h-[400px]">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Message Body</label>
                <textarea
                  placeholder="Type your message here... Use standard text formatting. We will automatically add the greeting and footer."
                  required
                  className="w-full flex-grow rounded-lg border border-gray-300 px-4 py-3 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none resize-none"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
                <p className="mt-2 text-[11px] text-gray-500 italic">
                  Note: This email will be sent from support@halalcert.com.ng on behalf of the HDI Team. Links starting with https:// or www. (or [Label](https://...)) are automatically converted into clickable links.
                </p>
              </div>
            </div>

            {/* Send Test Email Bar */}
            <div className="px-6 py-4 bg-amber-50/70 border-t border-amber-100">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 shrink-0">
                  <FlaskConical className="w-4 h-4 text-amber-700" />
                  <span>Send Test Email:</span>
                </div>
                <div className="flex flex-1 gap-2 min-w-0">
                  <input
                    type="email"
                    placeholder="Enter test email address..."
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendTestEmail();
                      }
                    }}
                    className="flex-1 min-w-0 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] outline-none"
                  />
                  {user?.email && testEmail !== user.email && (
                    <button
                      type="button"
                      onClick={() => setTestEmail(user.email)}
                      className="px-2.5 py-2 rounded-lg border border-amber-200 bg-white text-xs font-medium text-amber-800 hover:bg-amber-100/60 shrink-0 cursor-pointer"
                    >
                      Use my email
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={isSendingTest || isSending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
                  >
                    {isSendingTest ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Send Test
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Sending to <span className="font-bold text-gray-900">{selectedEmails.length}</span> recipients
              </div>
              <button
                type="submit"
                disabled={isSending || (selectedEmails.length === 0 && !customEmailInput.trim())}
                onClick={(e) => {
                  if (!hasPrivilege('Application Officer') && !hasPrivilege('Certificate Officer')) {
                    e.preventDefault();
                    toast.error('You do not have permission to send bulk emails');
                    return;
                  }
                }}
                className="flex items-center gap-2 px-8 py-3 bg-[#00853b] text-white rounded-lg hover:bg-green-700 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Sending Emails...
                  </>
                ) : (
                  <>
                    {!hasPrivilege('Application Officer') && !hasPrivilege('Certificate Officer') ? <Lock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                    Send Bulk Email
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Recent Bulk Email History */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <History className="w-5 h-5 text-[#00853b]" />
              Recent Bulk Email History
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Inspect delivered recipients, error reasons for failed addresses, and retry failed deliveries
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchJobHistory(false)}
            disabled={isLoadingHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {isLoadingHistory && jobHistory.length === 0 ? (
          <div className="flex items-center justify-center py-10">
            <RefreshCw className="w-6 h-6 text-[#00853b] animate-spin" />
          </div>
        ) : jobHistory.length === 0 ? (
          <div className="text-center py-10 text-sm text-gray-500">
            No bulk emails have been recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobHistory.map((job) => {
              const isExpanded = expandedJobId === job._id;
              const detail = jobDetailsMap[job._id];
              const isRunning = job.status === 'queued' || job.status === 'in_progress';
              const sentList = detail?.sentEmails || [];
              const failedList = detail?.failedRecipients || [];

              return (
                <div key={job._id} className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-gray-900 truncate max-w-md">
                          {job.subject}
                        </h4>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(job.status)}`}>
                          {formatStatusLabel(job.status)}
                        </span>
                        {job.parentJobId && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                            Retry Run
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(job.createdAt).toLocaleString()}
                        </span>
                        {job.sentBy?.adminEmail && (
                          <span>By: {job.sentBy.adminName ? `${job.sentBy.adminName} (${job.sentBy.adminEmail})` : job.sentBy.adminEmail}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="flex items-center gap-3 text-xs font-medium bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                        <span className="text-green-700">Sent: <strong>{job.sentCount}/{job.totalCount}</strong></span>
                        <span className="text-gray-300">|</span>
                        <span className={job.failedCount > 0 ? 'text-red-600 font-semibold' : 'text-gray-500'}>
                          Failed: <strong>{job.failedCount}</strong>
                        </span>
                      </div>

                      {job.failedCount > 0 && !isRunning && (
                        <button
                          type="button"
                          onClick={() => handleRetryFailed(job._id)}
                          disabled={retryingJobId === job._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                        >
                          <RotateCcw className={`w-3.5 h-3.5 ${retryingJobId === job._id ? 'animate-spin' : ''}`} />
                          Retry Failed
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleJobDetails(job)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        {isExpanded ? 'Hide Details' : 'View Details'}
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      {loadingDetailId === job._id && !detail ? (
                        <div className="flex items-center gap-2 py-4 text-xs text-gray-500">
                          <RefreshCw className="w-4 h-4 animate-spin text-[#00853b]" />
                          Loading recipient delivery report...
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailTab('sent')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  detailTab === 'sent'
                                    ? 'bg-green-100 text-green-800 border border-green-200'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                Sent ({sentList.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setDetailTab('failed')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  detailTab === 'failed'
                                    ? 'bg-red-100 text-red-800 border border-red-200'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                Failed ({failedList.length})
                              </button>
                            </div>

                            {detailTab === 'sent' && sentList.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCopyEmails(sentList, `sent-${job._id}`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                              >
                                {copiedKey === `sent-${job._id}` ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                                Copy Sent Emails
                              </button>
                            )}

                            {detailTab === 'failed' && failedList.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCopyEmails(failedList.map((f) => f.email), `failed-${job._id}`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                              >
                                {copiedKey === `failed-${job._id}` ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                                Copy Failed Emails
                              </button>
                            )}
                          </div>

                          {detailTab === 'sent' ? (
                            sentList.length > 0 ? (
                              <div className="max-h-56 overflow-y-auto bg-green-50/40 border border-green-100 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-xs text-gray-700">
                                {sentList.map((email) => (
                                  <div key={email} className="flex items-center gap-1.5 truncate">
                                    <CheckCircle className="w-3.5 h-3.5 text-green-600 shrink-0" />
                                    <span className="truncate">{email}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-gray-500 py-3">No emails were delivered in this run yet.</p>
                            )
                          ) : failedList.length > 0 ? (
                            <div className="max-h-56 overflow-y-auto bg-red-50/40 border border-red-100 rounded-lg divide-y divide-red-100 text-xs">
                              {failedList.map((item) => (
                                <div key={item.email} className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                  <span className="font-semibold text-gray-900">{item.email}</span>
                                  <span className="text-red-700 break-all sm:text-right">
                                    {item.error} {item.attempts > 1 ? `(${item.attempts} attempts)` : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-500 py-3">No failed recipients for this run.</p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default BulkEmail;
