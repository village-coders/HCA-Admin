import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import {
  ArrowLeft, CheckCircle, Circle, ChevronDown, ChevronUp,
  Upload, Calendar, Loader2, FileText, Award, XCircle, Download,
  AlertCircle, Lock, Bell, FileCheck, X, Edit3, Clock
} from 'lucide-react';
import { RequestEditModal, AdminEditApplicationModal } from '../components/ApplicationEditRequestModals';
import './ApplicationProcess.css';
import { useAuth } from '../hooks/useAuth';


const API_BASE_URL = import.meta.env.VITE_BASE_URL;

// The 9 main process steps (step 1 label becomes dynamic based on category)
const BASE_STEPS = [
  { id: 1, label: 'APPLICATION RECEIVED' },
  { id: 2, label: 'APPLICATION ACCEPTED' },
  { id: 4, label: 'INVOICE SENT' },
  { id: 5, label: 'PAYMENT RECEIVED' },
  { id: 6, label: 'AUDIT SESSION', hasSubSteps: true },
  { id: 7, label: "INITIATE SHARI'A LOGSHEET" },
  { id: 8, label: "SHARI'A BOARD REVIEW" },
  { id: 9, label: 'APPLICATION SUCCESSFUL' },
  { id: 10, label: 'ISSUE CERTIFICATE' },
];

const AUDIT_SUB_STEPS = [
  { id: 1, label: 'Schedule Audit Date', type: 'date' },
  { id: 2, label: 'Assign Auditors', type: 'auditors' },
  { id: 3, label: 'Audited', type: 'confirm' },
  { id: 4, label: 'NC Report (Upload)', type: 'upload' },
  { id: 5, label: 'NC Report Closed', type: 'confirm' },
];


function StepBar({ step, currentStep, isCompleted, isActive, onClick }) {
  return (
    <div
      className="step-item"
      onClick={() => onClick(step)}
      style={{ cursor: 'pointer', flex: 1, textAlign: 'center', padding: '0 8px' }}
    >
      {/* Label */}
      <div style={{
        fontSize: '11px',
        fontWeight: 600,
        color: isCompleted ? '#15803d' : isActive ? '#1e40af' : '#6b7280',
        marginBottom: '10px',
        minHeight: '36px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1.3,
      }}>
        {step.label}
      </div>
      {/* Progress Bar + Circle */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* Line */}
        <div style={{
          position: 'absolute',
          top: '50%',
          left: 0,
          right: 0,
          height: '6px',
          backgroundColor: isCompleted ? '#22c55e' : '#e5e7eb',
          transform: 'translateY(-50%)',
          borderRadius: '3px',
        }} />
        {/* Circle */}
        <div style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          backgroundColor: isCompleted ? '#22c55e' : isActive ? '#fff' : '#fff',
          border: isCompleted ? '3px solid #22c55e' : isActive ? '3px solid #3b82f6' : '3px solid #d1d5db',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          zIndex: 2,
          transition: 'all 0.3s ease',
          boxShadow: isActive ? '0 0 0 4px rgba(59,130,246,0.2)' : 'none',
        }}>
          {isCompleted && <CheckCircle style={{ width: 16, height: 16, color: '#fff', fill: '#22c55e' }} />}
          {isActive && !isCompleted && <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#3b82f6' }} />}
        </div>
      </div>
    </div>
  );
}

export default function ApplicationProcess() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeStep, setActiveStep] = useState(null);
  const [auditExpanded, setAuditExpanded] = useState(false);
  const { user } = useAuth();

  // Dynamic steps: step 1 label changes based on application category
  const isRenewal = application?.category?.toLowerCase()?.includes('renewal');
  const isAdOn = application?.category?.toLowerCase()?.includes('ad-on');
  const STEPS = BASE_STEPS.map(s =>
    s.id === 1 ? { ...s, label: isRenewal ? 'RENEWAL APPLICATION' : isAdOn ? 'AD-ON APPLICATION' : 'APPLICATION RECEIVED' } : s
  );
  const ROW_ONE = STEPS.slice(0, 5);
  const ROW_TWO = STEPS.slice(5, 10);


  const hasPrivilege = (priv) => {
    if (user?.role === 'super admin') return true;
    return user?.privileges?.some(p => p?.toLowerCase() === priv?.toLowerCase()) || user?.privileges?.includes(priv);
  };

  const [showRefixModal, setShowRefixModal] = useState(false);
  const [refixDate, setRefixDate] = useState('');
  const [refixToDate, setRefixToDate] = useState('');
  const [refixTime, setRefixTime] = useState('');

  const handleOpenRefixModal = () => {
    const a = application?.processData?.audit;
    if (a?.scheduledDate) {
      const d = new Date(a.scheduledDate);
      setRefixDate(!isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '');
    } else {
      setRefixDate('');
    }
    if (a?.scheduledToDate) {
      const td = new Date(a.scheduledToDate);
      setRefixToDate(!isNaN(td.getTime()) ? td.toISOString().split('T')[0] : '');
    } else {
      setRefixToDate('');
    }
    setRefixTime(a?.scheduledTime || '');
    setShowRefixModal(true);
  };

  const handleRefixSubmit = () => {
    if (!refixDate || !refixTime) {
      toast.error('Please specify both the date and time.');
      return;
    }
    const finalToDate = refixToDate || refixDate;
    const formattedFrom = new Date(refixDate).toLocaleDateString();
    const formattedTo = new Date(finalToDate).toLocaleDateString();
    const displayRange = formattedFrom !== formattedTo ? `${formattedFrom} to ${formattedTo}` : formattedFrom;

    setConfirmModal({
      open: true,
      title: 'Confirm Refix Audit Date',
      message: `Are you sure you want to refix the audit date to ${displayRange} at ${refixTime}? The client and all assigned auditors will automatically receive notification emails with the updated date.`,
      onConfirm: () => {
        setConfirmModal({ open: false });
        setShowRefixModal(false);
        const payload = JSON.stringify({
          action: 'refix',
          date: refixDate,
          toDate: finalToDate,
          time: refixTime
        });
        submitStep(6, 1, payload);
      }
    });
  };

  const [showLogsheetModal, setShowLogsheetModal] = useState(false);
  const [logsheetData, setLogsheetData] = useState({
    companyName: '',
    companyEmail: '',
    auditReportFile: null,
    existingAuditReport: '',
    labResultFile: null,
    existingAdditionalDocs: [],
    additionalDocFiles: []
  });

  const handleOpenLogsheetModal = () => {
    const pData = application?.processData || {};
    const ncReportUrl = pData?.audit?.ncReport || pData?.audit?.ncReportFile || pData?.audit?.auditReportFile || '';
    const rawNcCorrections = pData?.audit?.ncCorrectionFile || [];
    const ncCorrections = Array.isArray(rawNcCorrections) ? rawNcCorrections : (rawNcCorrections ? [rawNcCorrections] : []);
    const existingCorrectiveDocs = ncCorrections.filter(Boolean).map((url, idx) => ({
      id: `corrective-${idx}`,
      name: url.split('/').pop() || `Corrective Action Doc #${idx + 1}`,
      url: url
    }));

    setLogsheetData(prev => ({
      companyName: application?.company?.companyName || prev.companyName || '',
      companyEmail: application?.company?.email || prev.companyEmail || '',
      existingAuditReport: prev.existingAuditReport !== null ? (prev.existingAuditReport || ncReportUrl) : '',
      auditReportFile: prev.auditReportFile || null,
      labResultFile: prev.labResultFile || null,
      existingAdditionalDocs: prev.existingAdditionalDocs?.length > 0 ? prev.existingAdditionalDocs : existingCorrectiveDocs,
      additionalDocFiles: prev.additionalDocFiles || []
    }));
    setShowLogsheetModal(true);
  };

  const NoPermissionView = ({ privilege }) => (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
      <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
      <h3 className="text-slate-800 font-semibold mb-1">Access Restricted</h3>
      <p className="text-sm text-slate-500">You need <strong>{privilege}</strong> privileges to perform actions in this step.</p>
    </div>
  );

  const [activeAuditSubStep, setActiveAuditSubStep] = useState(null);

  const [admins, setAdmins] = useState([]);


  // Form state
  const [auditDate, setAuditDate] = useState('');
  const [auditTime, setAuditTime] = useState('');
  const [proposedDates, setProposedDates] = useState([
    { date: '', fromTime: '', toDate: '' },
    { date: '', fromTime: '', toDate: '' }
  ]);
  const [auditLeadName, setAuditLeadName] = useState('');
  const [auditLeadEmail, setAuditLeadEmail] = useState('');
  const [auditLeadPhone, setAuditLeadPhone] = useState('');
  const [auditors, setAuditors] = useState([{ name: '', email: '', phone: '', role: 'Lead Auditor' }]);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [ncReportFile, setNcReportFile] = useState(null);
  const [prepDoc1, setPrepDoc1] = useState(null);
  const [prepDoc2, setPrepDoc2] = useState(null);
  const [prepDoc3, setPrepDoc3] = useState(null);

  const [certNumber, setCertNumber] = useState('');
  const [certExpiryDate, setCertExpiryDate] = useState('');
  const [certFiles, setCertFiles] = useState([]);
  const [certLabelFiles, setCertLabelFiles] = useState([]);
  const [isReuploadingCert, setIsReuploadingCert] = useState(false);
  const [isReuploadingInvoice, setIsReuploadingInvoice] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });
  const [ncRejectModal, setNcRejectModal] = useState({ open: false, reason: '' });
  const [ncRejectReason, setNcRejectReason] = useState('');
  const [ncRejectFiles, setNcRejectFiles] = useState([]);
  const [showProofRejectForm, setShowProofRejectForm] = useState(false);
  const [proofRejectReason, setProofRejectReason] = useState('');
  const [rejectingProof, setRejectingProof] = useState(false);
  const [remindingInvoice, setRemindingInvoice] = useState(false);

  const resolveUrl = (path) => {
    if (!path) return '';
    if (Array.isArray(path)) {
        if (path.length === 0) return '';
        path = path[0];
    }
    if (typeof path !== 'string') return '';
    if (path.startsWith('http')) return path;
    const cleanPath = path.startsWith('/api') ? path.replace('/api', '') : path;
    return `${API_BASE_URL}${cleanPath}`;
  };
  const [appInvoice, setAppInvoice] = useState(null);
  const [appProducts, setAppProducts] = useState([]);
  const [appCertificate, setAppCertificate] = useState(null);
  const [showRequestEditModal, setShowRequestEditModal] = useState(false);
  const [showAdminEditModal, setShowAdminEditModal] = useState(false);

  const getToken = () => JSON.parse(localStorage.getItem('accessToken'));

  const fetchApplication = useCallback(async () => {
    try {
      setLoading(true);
      const [appRes, invRes, prodRes, certRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/applications/${id}`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }),
        axios.get(`${API_BASE_URL}/invoices`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }),
        axios.get(`${API_BASE_URL}/products/admin-all?applicationId=${id}`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }),
        axios.get(`${API_BASE_URL}/certificates?applicationId=${id}`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }).catch(() => ({ data: [] }))
      ]);
      const { data } = appRes;
      setApplication(data);
      const invoices = invRes.data;
      const currentInvoice = invoices.find(inv => inv.applicationId?._id === id || inv.applicationId === id);
      setAppInvoice(currentInvoice || null);

      const productsData = prodRes.data.products || [];
      const currentProducts = productsData.filter(p => p.applicationId?._id === id || p.applicationId === id);
      setAppProducts(currentProducts);

      const certs = Array.isArray(certRes?.data) ? certRes.data : [];
      const currentCert = certs.find(c => c.applicationId?._id === id || c.applicationId === id) || data.certificate || null;
      setAppCertificate(currentCert);

      if (data.processData?.certificateNumber) {
        setCertNumber(data.processData.certificateNumber);
      } else if (data.applicationNumber) {
        setCertNumber(data.applicationNumber);
      }

      if (data.processData?.certificateExpiryDate) {
        try {
          const d = new Date(data.processData.certificateExpiryDate);
          setCertExpiryDate(!isNaN(d.getTime()) ? d.toISOString().split('T')[0] : data.processData.certificateExpiryDate);
        } catch {
          setCertExpiryDate(data.processData.certificateExpiryDate);
        }
      }

      // Pre-fill logsheet data
      const ncReportUrl = data.processData?.audit?.ncReport || data.processData?.audit?.ncReportFile || data.processData?.audit?.auditReportFile || '';
      const rawNcCorrections = data.processData?.audit?.ncCorrectionFile || [];
      const ncCorrections = Array.isArray(rawNcCorrections) ? rawNcCorrections : (rawNcCorrections ? [rawNcCorrections] : []);
      const existingCorrectiveDocs = ncCorrections.filter(Boolean).map((url, idx) => ({
        id: `corrective-${idx}`,
        name: url.split('/').pop() || `Corrective Action Doc #${idx + 1}`,
        url: url
      }));

      setLogsheetData(prev => ({
        ...prev,
        companyName: data.company?.companyName || prev.companyName || '',
        companyEmail: data.company?.email || prev.companyEmail || '',
        existingAuditReport: prev.existingAuditReport !== undefined && prev.existingAuditReport !== '' ? prev.existingAuditReport : ncReportUrl,
        existingAdditionalDocs: prev.existingAdditionalDocs?.length > 0 ? prev.existingAdditionalDocs : existingCorrectiveDocs,
      }));

      if (data.processData?.audit) {
        if (data.processData.audit.scheduledDate) setAuditDate(new Date(data.processData.audit.scheduledDate).toISOString().split('T')[0]);
        if (data.processData.audit.scheduledTime) setAuditTime(data.processData.audit.scheduledTime);
        if (data.processData.audit.leadAuditorName) setAuditLeadName(data.processData.audit.leadAuditorName);
        if (data.processData.audit.leadAuditorEmail) setAuditLeadEmail(data.processData.audit.leadAuditorEmail);
        if (data.processData.audit.leadAuditorPhone) setAuditLeadPhone(data.processData.audit.leadAuditorPhone);
        if (data.processData.audit.proposedDates && data.processData.audit.proposedDates.length > 0) {
          const datesToSet = data.processData.audit.proposedDates.slice(0, 2);
          setProposedDates(datesToSet.map(pd => ({
            date: pd.date ? new Date(pd.date).toISOString().split('T')[0] : '',
            fromTime: pd.fromTime || pd.time || '',
            toDate: pd.toDate ? new Date(pd.toDate).toISOString().split('T')[0] : '',
            isCounter: pd.isCounter || false
          })));
        }
        if (data.processData.audit.auditors && data.processData.audit.auditors.length > 0) {
          setAuditors(data.processData.audit.auditors);
        } else if (data.processData.audit.leadAuditorName) {
          setAuditors([{
            name: data.processData.audit.leadAuditorName,
            email: data.processData.audit.leadAuditorEmail || '',
            phone: data.processData.audit.leadAuditorPhone || '',
            role: 'Lead Auditor'
          }]);
        }
      }
    } catch (err) {
      toast.error('Failed to load application');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleRejectProof = async () => {
    if (!appInvoice?._id) {
      toast.error('No invoice found for this application');
      return;
    }
    if (!proofRejectReason.trim()) {
      toast.error('Please provide a reason for rejecting the proof of payment');
      return;
    }
    try {
      setRejectingProof(true);
      await axios.put(
        `${API_BASE_URL}/invoices/${appInvoice._id}/reject-proof`,
        { reason: proofRejectReason.trim() },
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      toast.success('Proof of payment rejected. The applicant has been notified.');
      setShowProofRejectForm(false);
      setProofRejectReason('');
      await fetchApplication();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject proof of payment');
    } finally {
      setRejectingProof(false);
    }
  };

  const fetchAdmins = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/users/admin`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      setAdmins(data.users || []);
    } catch (err) {
      console.error('Failed to fetch admins:', err);
    }
  }, []);


  const handleDownloadCertificate = async (certPath = null) => {
    try {
      const { data: certs } = await axios.get(`${API_BASE_URL}/certificates?applicationId=${id}`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });

      const cert = certs.find(c => c.applicationId?._id === id || c.applicationId === id);

      if (!cert) {
        toast.error('Certificate record not found');
        return;
      }

      const pathsToDownload = certPath ? [certPath] : (cert.pdfPaths || [cert.pdfPath]);

      if (pathsToDownload.length === 0) {
        toast.error('No certificate files found');
        return;
      }

      toast.loading(`Downloading certificate${pathsToDownload.length > 1 ? 's' : ''}...`, { id: "download-cert" });

      for (let i = 0; i < pathsToDownload.length; i++) {
        const path = pathsToDownload[i];
        const downloadUrl = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/api') ? path.replace('/api', '') : path}`;

        window.open(downloadUrl, '_blank', 'noopener,noreferrer');

        const response = await fetch(downloadUrl, {
          headers: { Authorization: `Bearer ${getToken()}` }
        });
        if (!response.ok) throw new Error("Failed to fetch file");

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const filename = `Certificate_${application.applicationNumber}${pathsToDownload.length > 1 ? `_${i + 1}` : ''}.pdf`;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
      toast.success("Download started", { id: "download-cert" });
    } catch (err) {
      console.error(err);
      toast.error('Failed to download certificate', { id: "download-cert" });
    }
  };

  const handleDownloadLabel = async (indexOrPath) => {
    try {
      let downloadUrl;
      if (typeof indexOrPath === 'number') {
        const paths = application.processData?.labelFiles || [];
        if (!paths[indexOrPath]) {
          toast.error('Label file not found');
          return;
        }
        downloadUrl = resolveUrl(paths[indexOrPath]);
      } else {
        downloadUrl = resolveUrl(indexOrPath);
      }

      toast.loading("Downloading label order...", { id: "download-label" });
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');

      const response = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      if (!response.ok) throw new Error("Failed to fetch file");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `LabelOrder_${application.applicationNumber}_${typeof indexOrPath === 'number' ? indexOrPath + 1 : 'file'}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Label order downloaded", { id: "download-label" });
    } catch (err) {
      console.error(err);
      toast.error('Failed to download label order', { id: "download-label" });
    }
  };

  useEffect(() => { fetchApplication(); }, [fetchApplication]);
  useEffect(() => { fetchAdmins(); }, [fetchAdmins]);
  const processData = application?.processData || {};
  const auditSubStep = processData?.audit?.subStep || 0;
  // If audit session is still ongoing in substeps (subStep < 5 and shariaBoard not sent), main step tracking MUST stay on step 6
  const isAuditSessionOngoing = (application?.processStep >= 6 && auditSubStep < 5 && !processData?.shariaBoardSentAt);
  const effectiveProcessStep = isAuditSessionOngoing ? 6 : (application?.processStep || 1);
  const currentStep = Math.max(effectiveProcessStep, 2);

  // Automatically set active step on mount/load
  useEffect(() => {
    if (application && !activeStep) {
      const stepToOpen = STEPS.find(s => s.id === currentStep);
      if (stepToOpen) setActiveStep(stepToOpen);
    }
  }, [application, currentStep, activeStep]);


  const isStepCompleted = (stepId) => {
    if (stepId === 1) return true;
    if (stepId === 6) return (auditSubStep >= 5 || !!processData?.shariaBoardSentAt) && currentStep >= 7;
    if (stepId < currentStep) return true;
    if (stepId === 7 && processData?.shariaBoardSentAt) return true;
    if (stepId === 8 && processData?.certificationApprovedAt) return true;
    if (stepId === 9 && processData?.processingStartedAt) return true;
    if (stepId === 10 && application?.status === 'Issued') return true;
    return false;
  };

  const isStepActive = (stepId) => stepId === currentStep;
  const canActivateStep = (stepId) => stepId === 1 || stepId <= currentStep;

  const handleStepClick = (step) => {
    if (!canActivateStep(step.id)) {
      toast.info('Complete previous steps first');
      return;
    }
    if (activeStep?.id === step.id) {
      setActiveStep(null);
      setAuditExpanded(false);
      setIsReuploadingCert(false);
      setIsReuploadingInvoice(false);
    } else {
      setActiveStep(step);
      if (step.id === 6) setAuditExpanded(true);
      else setAuditExpanded(false);
      setIsReuploadingCert(false);
      setIsReuploadingInvoice(false);
    }
  };

  const submitStep = async (stepId, subStep = null, extraData = null, file = null, additionalBody = {}) => {
    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('step', stepId);
      if (subStep) formData.append('subStep', subStep);
      if (extraData) formData.append('data', extraData);
      if (file) {
        if (Array.isArray(file)) {
          file.forEach(f => formData.append('file', f));
        } else {
          formData.append('file', file);
        }
      }

      // Append additional body fields (like certNumber, expiryDate)
      Object.keys(additionalBody).forEach(key => {
        if (key === 'labelFiles' && Array.isArray(additionalBody[key])) {
          additionalBody[key].forEach(f => formData.append('label', f));
        } else if (key === 'prepFiles' && Array.isArray(additionalBody[key])) {
          additionalBody[key].forEach(f => formData.append('prepDoc', f));
        } else if (key === 'ncRejectFilesList' && Array.isArray(additionalBody[key])) {
          additionalBody[key].forEach(f => formData.append('ncRejectFile', f));
        } else {
          formData.append(key, additionalBody[key]);
        }
      });

      const { data } = await axios.patch(
  `${API_BASE_URL}/applications/${id}/process`,
  formData,
  { headers: { Authorization: `Bearer ${getToken()}` } }
);
      setApplication(data.application);

      let formattedLabel = '';
      if (stepId === 6 && subStep === 5 && extraData && extraData.includes('rejectNc')) {
        formattedLabel = 'NC Corrections Rejected';
      } else if (stepId === 10 && application?.status === 'Issued') {
        formattedLabel = 'Certificate Updated';
      } else if (stepId === 4 && (application?.processData?.invoiceFile || application?.processData?.invoiceSentAt)) {
        formattedLabel = 'Invoice Reuploaded';
      } else {
        const stepLabel = (stepId === 6 && subStep)
          ? AUDIT_SUB_STEPS.find(s => s.id === parseInt(subStep))?.label
          : STEPS.find(s => s.id === stepId)?.label || 'Step';

        formattedLabel = stepLabel.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      }

      toast.success(`${formattedLabel} Successfully!`);
      setActiveStep(null);
      setAuditExpanded(false);
      if (stepId === 4) {
        setIsReuploadingInvoice(false);
        setInvoiceFile(null);
        await fetchApplication();
      }
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update step');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const certStatus = appCertificate?.status || application?.certificate?.status || application?.processData?.certificateStatus || '';
  const isCertInactive = certStatus?.toLowerCase() === 'inactive';

  const handleStartReuploadCert = async () => {
    if (isCertInactive) {
      toast.error('This certificate is Inactive and cannot be reuploaded.');
      return;
    }
    let num = application?.processData?.certificateNumber || application?.applicationNumber || '';
    let exp = '';
    if (application?.processData?.certificateExpiryDate) {
      try {
        const d = new Date(application.processData.certificateExpiryDate);
        exp = !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : application.processData.certificateExpiryDate;
      } catch {
        exp = application.processData.certificateExpiryDate;
      }
    }

    if (!exp || !num) {
      try {
        const { data: certs } = await axios.get(`${API_BASE_URL}/certificates?applicationId=${id}`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        });
        const cert = certs.find(c => c.applicationId?._id === id || c.applicationId === id);
        if (cert) {
          if (!num && cert.certificateNumber) num = cert.certificateNumber;
          if (!exp && cert.expiryDate) {
            const d = new Date(cert.expiryDate);
            exp = !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '';
          }
        }
      } catch (err) {
        console.error('Failed to load certificate fallback details:', err);
      }
    }

    setCertNumber(num);
    setCertExpiryDate(exp);
    setCertFiles([]);
    setCertLabelFiles([]);
    setIsReuploadingCert(true);
  };

  // Improved: manual certificate issuance / reupload
  const handleIssueCertificate = async () => {
    if (isCertInactive) {
      toast.error('This certificate is Inactive and cannot be reuploaded.');
      return;
    }
    const hasFiles = certFiles.length > 0 || (application?.processData?.certificateFiles && application?.processData?.certificateFiles.length > 0);
    if (!hasFiles || !certExpiryDate || !certNumber) {
      toast.error('Please provide certificate files, number and expiry date');
      return;
    }
    const success = await submitStep(10, null, null, certFiles.length > 0 ? certFiles : null, { certNumber, expiryDate: certExpiryDate, labelFiles: certLabelFiles });
    if (success) {
      setCertFiles([]);
      setCertLabelFiles([]);
      setIsReuploadingCert(false);
      fetchApplication();
    }
  };

  // Reject application
  const handleRejectApplication = async () => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }
    
    setConfirmModal({
      open: true,
      title: 'Reject Application',
      message: 'Are you sure you want to reject this application? This action will notify the client.',
      onConfirm: async () => {
        setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
        try {
          setRejecting(true);
          await axios.put(
            `${API_BASE_URL}/applications/${id}/reject`,
            { reason: rejectReason },
            { headers: { Authorization: `Bearer ${getToken()}` } }
          );
          toast.success('Application rejected successfully');
          setShowRejectForm(false);
          setRejectReason('');
          await fetchApplication();
          setActiveStep(currentStep);

          // Pre-fill logsheet data (if res is defined locally)
          if (typeof res !== 'undefined' && res.data) {
            setLogsheetData({
              companyName: res.data.company?.companyName || '',
              companyEmail: res.data.company?.email || '',
              auditReport: res.data.processData?.audit?.auditReportFile || ''
            });
          }
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to reject application');
        } finally {
          setRejecting(false);
        }
      }
    });
  };

  const handleApproveProduct = async (productId) => {
    try {
      await axios.put(`${API_BASE_URL}/products/approve/${productId}`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      toast.success('Product acknowledged');
      fetchApplication();
    } catch (err) {
      toast.error('Failed to approve product');
    }
  };

  const handleRemindNcCorrection = async () => {
    if (!processData?.audit?.auditId) return;
    setSaving(true);
    try {
      await axios.post(`${API_BASE_URL}/audits/${processData.audit.auditId}/nc-remind`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      toast.success('Reminder sent to client');
      fetchApplication();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reminder');
    } finally {
      setSaving(false);
    }
  };

  const handleSendInvoiceReminder = async (invoiceId) => {
    if (!invoiceId) return;
    setRemindingInvoice(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/invoices/${invoiceId}/remind`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      toast.success(res.data.message || 'Payment reminder sent to client');
      fetchApplication();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reminder');
    } finally {
      setRemindingInvoice(false);
    }
  };

  const handleRejectProduct = async (productId) => {
    try {
      await axios.put(`${API_BASE_URL}/products/reject/${productId}`, {}, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      toast.success('Product rejected');
      fetchApplication();
    } catch (err) {
      toast.error('Failed to reject product');
    }
  };

  const MAX_FILE_SIZE_MB = 20;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const executeCreateLogsheet = async () => {
    setSaving(true);
    const formData = new FormData();
    formData.append('applicationId', id);
    formData.append('companyName', logsheetData.companyName);
    formData.append('companyEmail', logsheetData.companyEmail);
    if (logsheetData.auditReportFile) {
      formData.append('auditReport', logsheetData.auditReportFile);
    }
    if (logsheetData.existingAuditReport) {
      formData.append('existingAuditReport', logsheetData.existingAuditReport);
    }
    if (logsheetData.labResultFile) {
      formData.append('labResult', logsheetData.labResultFile);
    }
    const existingUrls = (logsheetData.existingAdditionalDocs || [])
      .map(doc => (typeof doc === 'string' ? doc : doc.url))
      .filter(Boolean);
    formData.append('existingAdditionalDocuments', JSON.stringify(existingUrls));

    for (const doc of logsheetData.additionalDocFiles) {
      if (doc) formData.append('additionalDocuments', doc);
    }

    try {
      await axios.post(`${API_BASE_URL}/logsheets/create`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${getToken()}`
        }
      });
      toast.success('Logsheet created successfully');
      setShowLogsheetModal(false);
      fetchApplication(); // Refresh data
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create logsheet');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLogsheet = async () => {
    const hasAuditReport = !!logsheetData.auditReportFile || !!logsheetData.existingAuditReport;
    if (!logsheetData.companyName || !logsheetData.companyEmail || !hasAuditReport) {
      toast.error('Please fill all required fields (Company name, email, and audit report are required)');
      return;
    }
    // Validate audit report size
    if (logsheetData.auditReportFile && logsheetData.auditReportFile.size > MAX_FILE_SIZE_BYTES) {
      toast.error(`Audit report file exceeds ${MAX_FILE_SIZE_MB}MB limit`);
      return;
    }
    // Validate lab result size
    if (logsheetData.labResultFile && logsheetData.labResultFile.size > MAX_FILE_SIZE_BYTES) {
      toast.error(`Lab result file exceeds ${MAX_FILE_SIZE_MB}MB limit`);
      return;
    }
    // Validate additional doc sizes
    for (const doc of logsheetData.additionalDocFiles) {
      if (doc && doc.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`Additional document "${doc.name}" exceeds ${MAX_FILE_SIZE_MB}MB limit`);
        return;
      }
    }

    await executeCreateLogsheet();
  };

  const renderActionPanel = () => {
    if (!activeStep) return null;

    const step = activeStep;
    const isComplete = isStepCompleted(step.id);
    const isCurrentActive = isStepActive(step.id);

    if (step.id === 1) {
      return (
        <div className="action-panel">
          <h2 style={{ textAlign: 'center', fontWeight: 700, fontSize: '20px', marginBottom: '24px', textTransform: 'uppercase', letterSpacing: '1px' }}>
            {isRenewal ? 'RENEWAL APPLICATION' : isAdOn ? 'AD-ON APPLICATION' : 'APPLICATION RECEIVED'}
          </h2>
          <div className="details-grid">
            <div className="details-card">
              <h3>Application Details</h3>
              <table className="details-table">
                <tbody>
                  <tr><td>Application Number:</td><td>{application?.applicationNumber}</td></tr>
                  <tr><td>Application Date:</td><td>{new Date(application?.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td></tr>
                  <tr><td>Application Category:</td><td>{application?.category}</td></tr>
                  <tr><td>Application Status:</td><td><span className="status-pill">{application?.status}</span></td></tr>
                </tbody>
              </table>
            </div>
            <div className="details-card">
              <h3>Company Details</h3>
              <table className="details-table">
                <tbody>
                  <tr><td>Company Name:</td><td>{application?.company?.companyName}</td></tr>
                  <tr><td>Registration No:</td><td>{application?.company?.registrationNo}</td></tr>
                  <tr><td>Email:</td><td>{application?.company?.email}</td></tr>
                  <tr><td>Phone:</td><td>{application?.company?.phone || 'N/A'}</td></tr>
                </tbody>
              </table>
            </div>
          </div>


        </div>
      );
    }

    if (step.id === 2) {
      if (isComplete && application?.status !== 'Rejected') return <CompletedPanel label="Application Accepted" timestamp={processData?.acceptedAt} />;
      if (application?.status === 'Rejected') {
        return (
          <div className="action-panel" style={{ borderLeft: '4px solid #dc2626' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <XCircle size={28} color="#dc2626" />
              <div>
                <h2 style={{ marginBottom: 0 }}>Application Rejected</h2>
                <p style={{ color: '#6b7280', fontSize: '13px', marginTop: '4px' }}>Reason: {application?.reason || 'No reason provided'}</p>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div className="action-panel">
          <h2>Accept or Reject Application</h2>
          <p>Review this application and choose to accept or reject it. A rejection requires a written reason.</p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
            {hasPrivilege('Application Officer') ? (
              <>
                <button className="action-btn-primary" onClick={() => {
                  setConfirmModal({
                    open: true,
                    title: 'Accept Application',
                    message: 'Are you sure you want to accept this application? This will progress the application to the next step.',
                    onConfirm: () => {
                      setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
                      setShowRejectForm(false); 
                      submitStep(2);
                    }
                  });
                }} disabled={saving}>
                  {saving ? <Loader2 className="spin" size={16} /> : <CheckCircle size={16} />}
                  {saving ? 'Processing...' : 'Accept Application'}
                </button>
                <button
                  className="action-btn-primary"
                  style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
                  onClick={() => setShowRejectForm(prev => !prev)}
                  disabled={saving}
                >
                  <XCircle size={16} />
                  Reject Application
                </button>
              </>
            ) : (
              <NoPermissionView privilege="Application Officer" />
            )}
          </div>


          {showRejectForm && (
            <div style={{ marginTop: '20px', padding: '16px', background: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '8px' }}>
                Reason for Rejection <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Describe why this application is being rejected..."
                rows={4}
                className="form-input"
                style={{ resize: 'vertical', width: '100%' }}
              />
              <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
                <button
                  className="action-btn-primary"
                  style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
                  onClick={handleRejectApplication}
                  disabled={rejecting || !rejectReason.trim()}
                >
                  {rejecting ? <Loader2 className="spin" size={14} /> : <XCircle size={14} />}
                  {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
                <button
                  onClick={() => { setShowRejectForm(false); setRejectReason(''); }}
                  style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontSize: '14px' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (step.id === 4) {
      const isRejected = appInvoice?.status === 'Cancelled';
      const hasUploadedProof = !!appInvoice?.proofOfPayment;
      const canManageInvoice = hasPrivilege('Accountant');

      return (
        <div className="action-panel">
          {isComplete && processData?.invoiceFile && (
            <CompletedPanel label="Invoice Sent" timestamp={processData?.invoiceUpdatedAt || processData?.invoiceSentAt}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
                <a href={resolveUrl(processData.invoiceFile)} target="_blank" rel="noreferrer" className="file-link">
                  <FileText size={16} /> View Current Invoice
                </a>

                {canManageInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsReuploadingInvoice(prev => !prev);
                      setInvoiceFile(null);
                    }}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: isReuploadingInvoice ? '#f3f4f6' : '#ecfdf5',
                      color: isReuploadingInvoice ? '#374151' : '#065f46',
                      border: isReuploadingInvoice ? '1px solid #d1d5db' : '1px solid #a7f3d0',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Upload size={14} />
                    {isReuploadingInvoice ? 'Cancel Reupload' : 'Reupload Invoice'}
                  </button>
                )}
              </div>

              {processData?.invoiceUpdatedAt && processData?.invoiceSentAt && (
                <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                  Originally sent: {new Date(processData.invoiceSentAt).toLocaleString()}
                </p>
              )}

              {isRejected && (
                <div style={{ marginTop: '15px', padding: '15px', backgroundColor: '#fee2e2', borderRadius: '8px' }}>
                  <h4 style={{ color: '#991b1b', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                    <XCircle size={16} /> Invoice Rejected by Client
                  </h4>
                  <p style={{ fontSize: '14px', color: '#7f1d1d', margin: 0 }}>
                    <strong>Reason:</strong> {appInvoice?.rejectionReason || 'No reason provided'}
                  </p>
                </div>
              )}

              {appInvoice && !processData?.paymentConfirmedAt && !isRejected && (
                <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  {appInvoice.reminderSentAt && (
                    <p style={{ margin: 0, fontSize: '12px', color: '#b45309', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Bell size={14} /> Last reminder sent: {new Date(appInvoice.reminderSentAt).toLocaleString()}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmModal({
                        open: true,
                        title: 'Send Invoice Payment Reminder',
                        message: `This will send an email reminder to ${application?.company?.companyName || 'the client'} requesting payment for invoice ${appInvoice.invoiceNumber}. Proceed?`,
                        onConfirm: () => {
                          setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
                          handleSendInvoiceReminder(appInvoice._id);
                        }
                      });
                    }}
                    disabled={remindingInvoice || saving}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#f0fdf4',
                      color: '#166534',
                      border: '1px solid #bbf7d0',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    {remindingInvoice ? <Loader2 className="spin" size={14} /> : <Bell size={14} />}
                    {remindingInvoice ? 'Sending Reminder...' : 'Remind Client to Pay'}
                  </button>
                </div>
              )}
            </CompletedPanel>
          )}

          {(!isComplete || isRejected || isReuploadingInvoice) && (
            <div style={{ marginTop: isComplete ? '20px' : '0' }}>
              <h2>{isRejected ? 'Re-issue Invoice' : isReuploadingInvoice ? 'Reupload / Replace Invoice' : 'Upload Invoice'}</h2>
              <p>
                {isRejected
                  ? 'The applicant has rejected the previous invoice. Upload the corrected invoice document to send to the applicant.'
                  : isReuploadingInvoice
                  ? 'Upload an updated invoice document to replace the current invoice and notify the applicant.'
                  : 'Upload the invoice document to send to the applicant.'}
              </p>

              {isReuploadingInvoice && processData?.paymentConfirmedAt && (
                <div style={{ marginBottom: '14px', padding: '12px 14px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', color: '#1e40af', fontSize: '13px' }}>
                  <AlertCircle size={15} style={{ verticalAlign: 'middle', marginRight: '6px', display: 'inline' }} />
                  Payment has already been confirmed for this application. Reuploading will update the invoice document on file.
                </div>
              )}

              <div className="upload-area" onClick={() => document.getElementById('invoice-upload').click()}>
                <Upload size={32} color="#9ca3af" />
                <p>{invoiceFile ? invoiceFile.name : 'Click to select invoice file'}</p>
                <span>PDF, DOC, DOCX up to 20MB</span>
                {invoiceFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInvoiceFile(null);
                      const input = document.getElementById('invoice-upload');
                      if (input) input.value = '';
                    }}
                    style={{
                      marginTop: '8px',
                      background: 'transparent',
                      border: 'none',
                      color: '#dc2626',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <X size={12} /> Remove file
                  </button>
                )}
              </div>
              <input type="file" id="invoice-upload" hidden accept=".pdf,.doc,.docx" onChange={e => {
                const file = e.target.files[0];
                if (file && file.size > 20 * 1024 * 1024) {
                  toast.error(`File "${file.name}" exceeds the 20MB size limit.`);
                  e.target.value = "";
                  return;
                }
                setInvoiceFile(file);
              }} />

              {canManageInvoice ? (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '16px' }}>
                  <button
                    className="action-btn-primary"
                    onClick={async () => {
                      if (!invoiceFile) {
                        toast.error('Please select an invoice file to upload.');
                        return;
                      }

                      if (isReuploadingInvoice) {
                        setConfirmModal({
                          open: true,
                          title: 'Reupload Invoice',
                          message: 'Are you sure you want to reupload this invoice? This will replace the previous invoice document and notify the applicant.',
                          onConfirm: async () => {
                            setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
                            await submitStep(4, null, null, invoiceFile);
                          }
                        });
                        return;
                      }

                      await submitStep(4, null, null, invoiceFile);
                    }}
                    disabled={saving || !invoiceFile}
                  >
                    {saving ? <Loader2 className="spin" size={16} /> : <Upload size={16} />}
                    {saving
                      ? 'Uploading...'
                      : (isRejected
                          ? 'Upload & Re-issue Invoice'
                          : isReuploadingInvoice
                          ? 'Reupload & Send Invoice'
                          : 'Upload & Send Invoice')}
                  </button>

                  {isReuploadingInvoice && (
                    <button
                      type="button"
                      className="action-btn-secondary"
                      onClick={() => {
                        setIsReuploadingInvoice(false);
                        setInvoiceFile(null);
                      }}
                      style={{ width: 'auto', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ) : (
                <NoPermissionView privilege="Accountant" />
              )}
            </div>
          )}
        </div>
      );
    }

    if (step.id === 5) {
      const proofUrl = appInvoice?.proofOfPayment || processData?.proofOfPayment;
      const hasProof = !!proofUrl;

      if (isComplete) {
        return (
          <CompletedPanel label="Payment Received" timestamp={processData?.paymentConfirmedAt}>
            {hasProof ? (
              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileCheck size={18} color="#16a34a" />
                  <span style={{ fontWeight: 600, color: '#166534', fontSize: '14px' }}>
                    Proof of Payment (Approved)
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#4b5563', margin: 0 }}>
                  The applicant uploaded a proof of payment document for this application.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
                  <a
                    href={resolveUrl(proofUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="file-link"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 16px',
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      border: '1px solid #bfdbfe',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    <Download size={15} /> View Uploaded Document
                  </a>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: '12px', padding: '10px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', color: '#64748b', fontSize: '13px' }}>
                Payment has been confirmed. No proof of payment document was uploaded.
              </div>
            )}
          </CompletedPanel>
        );
      }

      const proofRejected = appInvoice?.status === 'Proof Rejected';

      return (
        <div className="action-panel">
          <h2>Confirm Payment</h2>

          {/* Proof Rejected Status Banner */}
          {proofRejected && (
            <div style={{ marginBottom: '16px', padding: '14px', backgroundColor: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '8px' }}>
              <h4 style={{ color: '#b45309', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                <AlertCircle size={16} /> Proof of Payment Rejected
              </h4>
              <p style={{ fontSize: '13px', color: '#92400e', margin: 0 }}>
                <strong>Reason:</strong> {appInvoice?.proofRejectionReason || 'No reason provided'}
              </p>
              <p style={{ fontSize: '12px', color: '#b45309', marginTop: '6px', marginBottom: 0 }}>
                Waiting for applicant to upload a corrected proof of payment.
              </p>
            </div>
          )}

          {/* Proof Document Panel */}
          {hasProof ? (
            <div style={{ marginBottom: '16px', padding: '16px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} color="#2563eb" />
                <span style={{ fontWeight: 600, color: '#1e40af', fontSize: '14px' }}>Proof of Payment Uploaded</span>
              </div>
              <p style={{ fontSize: '13px', color: '#1d4ed8', margin: 0 }}>The applicant has uploaded a proof of payment document for your review.</p>
              <a
                href={resolveUrl(proofUrl)}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 14px', background: '#2563eb', color: '#fff', borderRadius: '8px', fontSize: '13px', fontWeight: 500, textDecoration: 'none', width: 'fit-content', marginTop: '4px' }}
              >
                <Download size={14} /> View Uploaded Document
              </a>
            </div>
          ) : (
            <div style={{ marginBottom: '16px', padding: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', color: '#64748b', fontSize: '14px' }}>
              No proof of payment uploaded by applicant yet.
            </div>
          )}

          {hasPrivilege('Accountant') ? (
            <>
              {/* Inline Reject Proof Form */}
              {showProofRejectForm ? (
                <div style={{ marginBottom: '16px', padding: '16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px' }}>
                  <h4 style={{ color: '#991b1b', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', margin: '0 0 10px 0' }}>
                    <XCircle size={16} /> Reject Proof of Payment
                  </h4>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#7f1d1d', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                    Rejection Reason *
                  </label>
                  <textarea
                    rows={3}
                    value={proofRejectReason}
                    onChange={(e) => setProofRejectReason(e.target.value)}
                    placeholder="e.g. Bank transaction receipt is illegible / amount does not match invoice total..."
                    style={{ width: '100%', padding: '10px 12px', border: '1px solid #fca5a5', borderRadius: '7px', fontSize: '13px', fontFamily: 'inherit', resize: 'vertical', outline: 'none', boxSizing: 'border-box', background: '#fff' }}
                  />
                  {/* Quick suggestion chips */}
                  <div style={{ marginTop: '8px', marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {[
                      'Receipt is blurry / unreadable',
                      'Amount does not match invoice total',
                      'Transaction reference could not be verified',
                      'Beneficiary account does not match HDI account'
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setProofRejectReason(chip)}
                        style={{ fontSize: '11px', padding: '4px 10px', background: '#fee2e2', color: '#7f1d1d', border: '1px solid #fca5a5', borderRadius: '20px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => { setShowProofRejectForm(false); setProofRejectReason(''); }}
                      disabled={rejectingProof}
                      style={{ flex: 1, padding: '9px 0', border: '1px solid #d1d5db', background: '#fff', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', color: '#374151' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleRejectProof}
                      disabled={rejectingProof || !proofRejectReason.trim()}
                      style={{ flex: 1, padding: '9px 0', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', opacity: (rejectingProof || !proofRejectReason.trim()) ? 0.6 : 1 }}
                    >
                      {rejectingProof ? <Loader2 className="spin" size={14} /> : <XCircle size={14} />}
                      {rejectingProof ? 'Rejecting...' : 'Confirm Rejection'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p style={{ margin: '0 0 12px 0' }}>Confirm that payment has been received from the applicant.</p>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {hasProof && !proofRejected && (
                      <button
                        type="button"
                        onClick={() => setShowProofRejectForm(true)}
                        style={{ flex: 1, minWidth: '140px', padding: '10px 16px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <XCircle size={14} /> Reject Proof
                      </button>
                    )}
                    <button
                      className={`action-btn-primary ${!hasProof || proofRejected ? 'opacity-50 cursor-not-allowed' : ''}`}
                      style={{ flex: 2, minWidth: '180px' }}
                      onClick={() => submitStep(5)}
                      disabled={saving || !hasProof || proofRejected}
                    >
                      {saving ? <Loader2 className="spin" size={16} /> : <CheckCircle size={16} />}
                      {saving ? 'Processing...' : 'Confirm Payment Received'}
                    </button>
                  </div>
                  {proofRejected && (
                    <p style={{ marginTop: '10px', fontSize: '12px', color: '#b45309' }}>
                      Proof has been rejected. Awaiting re-upload from applicant before payment can be confirmed.
                    </p>
                  )}
                  {appInvoice && (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#374151' }}>Client Payment Reminder</p>
                        {appInvoice.reminderSentAt ? (
                          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Bell size={13} /> Last reminder sent: {new Date(appInvoice.reminderSentAt).toLocaleString()}
                          </p>
                        ) : (
                          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                            No reminder email sent yet.
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmModal({
                            open: true,
                            title: 'Send Invoice Payment Reminder',
                            message: `This will send an email reminder to ${application?.company?.companyName || 'the client'} requesting payment for invoice ${appInvoice.invoiceNumber}. Proceed?`,
                            onConfirm: () => {
                              setConfirmModal({ open: false, title: '', message: '', onConfirm: null });
                              handleSendInvoiceReminder(appInvoice._id);
                            }
                          });
                        }}
                        disabled={remindingInvoice || saving}
                        style={{
                          padding: '9px 16px',
                          backgroundColor: '#f0fdf4',
                          color: '#166534',
                          border: '1px solid #bbf7d0',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        {remindingInvoice ? <Loader2 className="spin" size={14} /> : <Bell size={14} />}
                        {remindingInvoice ? 'Sending Reminder...' : 'Remind Client to Pay'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <NoPermissionView privilege="Accountant" />
          )}
        </div>
      );
    }

    if (step.id === 6) {
      return (
        <div className="action-panel">
          <h2>Audit Session</h2>
          <p>Manage the audit process through the following sub-steps. Each must be completed in order.</p>
          <div className="audit-substeps">
            {AUDIT_SUB_STEPS.map((sub) => {
              const subCompleted = auditSubStep >= sub.id;
              const subActive = auditSubStep === sub.id - 1 && currentStep === 6;
              const canAccessSub = true; // Unlocked to allow out-of-order changes
              return (
                <div key={sub.id} className={`audit-substep ${subCompleted ? 'completed' : subActive ? 'active' : 'pending'} ${!canAccessSub ? 'locked' : ''}`}>
                  <div className="substep-header" onClick={() => canAccessSub && setActiveAuditSubStep(activeAuditSubStep === sub.id ? null : sub.id)}>
                    <div className="substep-indicator">
                      {subCompleted ? <CheckCircle size={18} color="#22c55e" fill="white" /> : <Circle size={18} color={subActive ? '#3b82f6' : '#d1d5db'} />}
                      <span>{sub.label}</span>
                    </div>
                    {canAccessSub && <ChevronDown size={16} style={{ transform: activeAuditSubStep === sub.id ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />}
                  </div>

                  {/* Sub-step action form */}
                  {activeAuditSubStep === sub.id && canAccessSub && (
                    <div className="substep-form">
                      {sub.type === 'date' && (
                        <>
                          {processData?.audit?.auditRejected && (
                            <div className="mb-4 bg-red-50 p-4 rounded-xl border border-red-100 flex gap-3 text-red-800 text-sm" style={{ marginBottom: '16px' }}>
                              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                              <div>
                                <p style={{ fontWeight: 600, marginBottom: '4px' }}>Previous Schedule Rejected by Client</p>
                                <p style={{ margin: 0 }}>Reason: {processData.audit.rejectReason || 'No reason provided.'}</p>
                              </div>
                            </div>
                          )}

                          {/* Phase 1: No proposed dates yet */}
                          {(!processData?.audit?.status || processData?.audit?.status === 'Rejected' || !processData?.audit?.proposedDates || processData?.audit?.proposedDates.length === 0) && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              <p className="text-sm text-slate-600 font-medium">Propose two date options with a time period for the client to choose from:</p>
                              {[0, 1].map((idx) => (
                                <div key={idx} style={{ padding: '16px', border: '1px dashed #cbd5e1', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#475569' }}>Option #{idx + 1}</span>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Date <span style={{ color: '#ef4444' }}>*</span></label>
                                      <input
                                        type="date"
                                        required
                                        // min={new Date().toISOString().split('T')[0]}
                                        value={proposedDates[idx]?.date || ''}
                                        onChange={(e) => {
                                          setProposedDates(prev => {
                                            const updated = [...prev];
                                            updated[idx] = { ...updated[idx], date: e.target.value, toDate: e.target.value };
                                            return updated;
                                          });
                                        }}
                                        className="form-input"
                                      />
                                    </div>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Time <span style={{ color: '#ef4444' }}>*</span></label>
                                      <input
                                        type="time"
                                        required
                                        value={proposedDates[idx]?.fromTime || ''}
                                        onChange={(e) => {
                                          setProposedDates(prev => {
                                            const updated = [...prev];
                                            updated[idx] = { ...updated[idx], fromTime: e.target.value };
                                            return updated;
                                          });
                                        }}
                                        className="form-input"
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {hasPrivilege('Audit Manager') ? (
                                <button
                                  className="action-btn-primary sm"
                                  style={{ width: 'fit-content' }}
                                  onClick={() => {
                                    const anyEmpty = proposedDates.some(pd => !pd.date || !pd.fromTime);
                                    if (anyEmpty) {
                                      toast.error('Please fill in the date and time for all options.');
                                      return;
                                    }
                                    setConfirmModal({
                                      open: true,
                                      title: 'Confirm Proposed Dates',
                                      message: 'Are you sure you want to propose these dates to the client? The client will receive an email notification.',
                                      onConfirm: () => {
                                        setConfirmModal({ open: false });
                                        const payload = JSON.stringify({
                                          action: 'propose',
                                          proposedDates: proposedDates
                                        });
                                        submitStep(6, 1, payload);
                                      }
                                    });
                                  }}
                                  disabled={saving}
                                >
                                  {saving ? <Loader2 className="spin" size={14} /> : <Calendar size={14} />}
                                  Propose Dates to Client
                                </button>
                              ) : (
                                <NoPermissionView privilege="Audit Manager" />
                              )}
                            </div>
                          )}

                          {/* Phase 2: Dates are proposed / client countered */}
                          {((processData?.audit?.status === 'Proposed' || processData?.audit?.status === 'Counter Proposed') || (!['Date Concluded', 'Scheduled'].includes(processData?.audit?.status) && processData?.audit?.proposedDates?.length > 0)) && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              <p className="text-sm font-semibold text-slate-700">
                                {processData?.audit?.status === 'Proposed'
                                  ? 'Proposed dates sent to client. Waiting for client to accept or propose alternatives.'
                                  : 'Client has countered some of the dates. Please choose one of the options to finalize the date:'}
                              </p>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {(processData?.audit?.proposedDates || []).map((pd, idx) => (
                                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', border: pd.isCounter ? '1px solid #f59e0b' : '1px solid #e2e8f0', borderRadius: '8px', background: pd.isCounter ? '#fffbeb' : '#f8fafc' }}>
                                    <div>
                                      <span style={{ fontWeight: 600, fontSize: '13px', display: 'block', color: '#1e293b' }}>
                                        Option #{idx + 1}: {new Date(pd.date).toLocaleDateString()}
                                        {pd.toDate && pd.date !== pd.toDate
                                          ? ` to ${new Date(pd.toDate).toLocaleDateString()}`
                                          : ''}
                                        {pd.fromTime ? ` at ${pd.fromTime}` : pd.time ? ` at ${pd.time}` : ''}
                                      </span>
                                      {pd.isCounter && (
                                        <span style={{ fontSize: '11px', color: '#d97706', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                          ⚠️ Client Proposed Alternative
                                        </span>
                                      )}
                                    </div>
                                    {hasPrivilege('Audit Manager') && (!['Date Concluded', 'Scheduled'].includes(processData?.audit?.status)) && (
                                      <button
                                        type="button"
                                        style={{ background: '#00853b', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                                        onClick={() => {
                                          setConfirmModal({
                                            open: true,
                                            title: 'Finalize Audit Date',
                                            message: 'Are you sure you want to finalize this date option? The client will receive an email notification.',
                                            onConfirm: () => {
                                              setConfirmModal({ open: false });
                                              const payload = JSON.stringify({
                                                action: 'finalizeDate',
                                                date: pd.date,
                                                time: pd.fromTime || pd.time,
                                                fromTime: pd.fromTime || pd.time,
                                                toDate: pd.toDate || pd.date
                                              });
                                              submitStep(6, 1, payload);
                                            }
                                          });
                                        }}
                                        disabled={saving}
                                      >
                                        Finalize This Option
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Phase 3: Date concluded — prompt to go to Assign Auditors sub-step */}
                          {processData?.audit?.status === 'Date Concluded' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '16px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '12px', color: '#047857', fontWeight: 600, textTransform: 'uppercase', display: 'block' }}>Date Concluded ✓</span>
                                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#064e3b' }}>
                                    {new Date(processData.audit.scheduledDate).toLocaleDateString()}
                                    {processData.audit.scheduledToDate && processData.audit.scheduledDate !== processData.audit.scheduledToDate
                                      ? ` to ${new Date(processData.audit.scheduledToDate).toLocaleDateString()}`
                                      : ''} at {processData.audit.scheduledTime}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <span style={{ fontSize: '12px', background: '#d1fae5', color: '#065f46', padding: '4px 10px', borderRadius: '12px', fontWeight: 600 }}>Finalized</span>
                                  {hasPrivilege('Refix Audit Date') && !processData?.audit?.auditedAt && (processData?.audit?.subStep || 0) < 3 && processData?.audit?.status !== 'Audited' && (
                                    <button
                                      type="button"
                                      onClick={handleOpenRefixModal}
                                      style={{ background: '#0284c7', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                    >
                                      <Calendar size={14} /> Refix Audit Date
                                    </button>
                                  )}
                                </div>
                              </div>
                              {processData?.audit?.refixedAt && (
                                <p style={{ fontSize: '12px', color: '#0284c7', margin: '-8px 0 0 0', fontWeight: 500 }}>
                                  ℹ Refixed on {new Date(processData.audit.refixedAt).toLocaleDateString()} by {processData.audit.refixedBy || 'Admin'}
                                </p>
                              )}
                              <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>Date is confirmed. Please proceed to <strong>Assign Auditors</strong> (sub-step 2) to assign auditors to this session.</p>
                            </div>
                          )}

                          {/* Phase 4: Audit Scheduled */}
                          {processData?.audit?.status === 'Scheduled' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '16px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '12px', color: '#047857', fontWeight: 600, textTransform: 'uppercase', display: 'block' }}>Scheduled Audit Date ✓</span>
                                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#064e3b' }}>
                                    {new Date(processData.audit.scheduledDate).toLocaleDateString()}
                                    {processData.audit.scheduledToDate && processData.audit.scheduledDate !== processData.audit.scheduledToDate
                                      ? ` to ${new Date(processData.audit.scheduledToDate).toLocaleDateString()}`
                                      : ''} at {processData.audit.scheduledTime}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <span style={{ fontSize: '12px', background: '#dcfce7', color: '#15803d', padding: '4px 10px', borderRadius: '12px', fontWeight: 600 }}>Scheduled</span>
                                  {hasPrivilege('Refix Audit Date') && !processData?.audit?.auditedAt && (processData?.audit?.subStep || 0) < 3 && processData?.audit?.status !== 'Audited' && (
                                    <button
                                      type="button"
                                      onClick={handleOpenRefixModal}
                                      style={{ background: '#0284c7', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                    >
                                      <Calendar size={14} /> Refix Audit Date
                                    </button>
                                  )}
                                </div>
                              </div>
                              {processData?.audit?.refixedAt && (
                                <p style={{ fontSize: '12px', color: '#0284c7', margin: '-8px 0 0 0', fontWeight: 500 }}>
                                  ℹ Refixed on {new Date(processData.audit.refixedAt).toLocaleDateString()} by {processData.audit.refixedBy || 'Admin'}
                                </p>
                              )}
                              <p className="text-sm font-semibold text-slate-700">Audit session scheduled. Auditors have been assigned — proceed to mark the audit as completed.</p>
                            </div>
                          )}
                        </>
                      )}
                      {sub.type === 'auditors' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          {(processData?.audit?.status !== 'Date Concluded' && processData?.audit?.status !== 'Scheduled' && !processData?.audit?.scheduledDate) && (
                            <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>Please finalize the audit date first (sub-step 1) before assigning auditors.</p>
                          )}
                          {(processData?.audit?.status === 'Date Concluded' || processData?.audit?.status === 'Scheduled' || processData?.audit?.scheduledDate) && (
                            <>
                              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '12px 16px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '13px', color: '#047857', fontWeight: 600 }}>Scheduled Date: </span>
                                  <span style={{ fontSize: '13px', color: '#064e3b' }}>
                                    {processData.audit.scheduledDate ? new Date(processData.audit.scheduledDate).toLocaleDateString() : 'N/A'}
                                    {processData.audit.scheduledToDate && processData.audit.scheduledDate !== processData.audit.scheduledToDate ? ` to ${new Date(processData.audit.scheduledToDate).toLocaleDateString()}` : ''} at {processData.audit.scheduledTime || 'N/A'}
                                  </span>
                                </div>
                                {hasPrivilege('Refix Audit Date') && !processData?.audit?.auditedAt && (processData?.audit?.subStep || 0) < 3 && processData?.audit?.status !== 'Audited' && (
                                  <button
                                    type="button"
                                    onClick={handleOpenRefixModal}
                                    style={{ background: '#0284c7', color: 'white', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                                  >
                                    <Calendar size={13} /> Refix Date
                                  </button>
                                )}
                              </div>
                              <label style={{ fontWeight: 600, fontSize: '14px' }}>Auditors List * <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 400 }}>(at least 1 Lead Auditor required)</span></label>
                              {auditors.map((auditor, idx) => (
                                <div key={idx} style={{ border: '1px solid #e2e8f0', padding: '16px', borderRadius: '12px', background: '#f8fafc' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                    <span style={{ fontWeight: 600, fontSize: '13px', color: '#475569' }}>Auditor #{idx + 1}</span>
                                    {auditors.length > 1 && (
                                      <button type="button" onClick={() => setAuditors(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Remove</button>
                                    )}
                                  </div>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Select Admin User (auto-fill)</label>
                                      <select className="form-input" value={admins.find(a => (a.fullName || a.name) === auditor.name)?._id || ''} onChange={(e) => { const admin = admins.find(a => a._id === e.target.value); if (admin) { setAuditors(prev => { const updated = [...prev]; updated[idx] = { ...updated[idx], name: admin.fullName || admin.name || '', email: admin.email || '', phone: admin.contact || '' }; return updated; }); } }}>
                                        <option value="">--- Select to auto-fill ---</option>
                                        {admins.map(admin => <option key={admin._id} value={admin._id}>{admin.fullName || admin.name} ({admin.email})</option>)}
                                      </select>
                                    </div>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Name *</label>
                                      <input type="text" value={auditor.name} onChange={(e) => { setAuditors(prev => { const updated = [...prev]; updated[idx] = { ...updated[idx], name: e.target.value }; return updated; }); }} placeholder="Full name" className="form-input" />
                                    </div>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Role *</label>
                                      <select value={auditor.role} onChange={(e) => { setAuditors(prev => { const updated = [...prev]; updated[idx] = { ...updated[idx], role: e.target.value }; return updated; }); }} className="form-input">
                                        <option value="Lead Auditor">Lead Auditor</option>
                                        <option value="Shari'a Auditor">Shari'a Auditor</option>
                                        <option value="Audit Trainee">Audit Trainee</option>
                                        <option value="Technical Auditor">Technical Auditor</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Email</label>
                                      <input type="email" value={auditor.email} onChange={(e) => { setAuditors(prev => { const updated = [...prev]; updated[idx] = { ...updated[idx], email: e.target.value }; return updated; }); }} placeholder="auditor@example.com" className="form-input" />
                                    </div>
                                    <div>
                                      <label style={{ fontSize: '12px', color: '#64748b' }}>Phone</label>
                                      <input type="tel" value={auditor.phone} onChange={(e) => { setAuditors(prev => { const updated = [...prev]; updated[idx] = { ...updated[idx], phone: e.target.value }; return updated; }); }} placeholder="+234..." className="form-input" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                              <button type="button" onClick={() => setAuditors(prev => [...prev, { name: '', email: '', phone: '', role: 'Audit Trainee' }])} style={{ width: 'fit-content', background: '#e2e8f0', color: '#334155', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>+ Add Another Auditor</button>
                              <div style={{ marginTop: '20px', borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginBottom: '20px' }}>
                                <label style={{ fontWeight: 600, fontSize: '14px' }}>Preparation Documents for Client</label>
                                <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>Upload up to 3 documents needed by the client to prepare for the audit. At least one is required.</p>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                                  <div>
                                    <label style={{ fontSize: '12px', color: '#64748b' }}>Document 1 (Required) *</label>
                                    <input type="file" onChange={(e) => {
                                      const file = e.target.files[0];
                                      if (file && file.size > 20 * 1024 * 1024) {
                                        toast.error(`File "${file.name}" exceeds the 20MB size limit.`);
                                        e.target.value = "";
                                        return;
                                      }
                                      setPrepDoc1(file);
                                    }} className="form-input" />
                                  </div>
                                  <div>
                                    <label style={{ fontSize: '12px', color: '#64748b' }}>Document 2 (Optional)</label>
                                    <input type="file" onChange={(e) => {
                                      const file = e.target.files[0];
                                      if (file && file.size > 20 * 1024 * 1024) {
                                        toast.error(`File "${file.name}" exceeds the 20MB size limit.`);
                                        e.target.value = "";
                                        return;
                                      }
                                      setPrepDoc2(file);
                                    }} className="form-input" />
                                  </div>
                                  <div>
                                    <label style={{ fontSize: '12px', color: '#64748b' }}>Document 3 (Optional)</label>
                                    <input type="file" onChange={(e) => {
                                      const file = e.target.files[0];
                                      if (file && file.size > 20 * 1024 * 1024) {
                                        toast.error(`File "${file.name}" exceeds the 20MB size limit.`);
                                        e.target.value = "";
                                        return;
                                      }
                                      setPrepDoc3(file);
                                    }} className="form-input" />
                                  </div>
                                </div>
                              </div>
                              {hasPrivilege('Audit Manager') ? (
                                <button
                                  className="action-btn-primary sm"
                                  style={{ marginTop: '8px' }}
                                  onClick={() => {
                                    const hasLead = auditors.some(a => a.role === 'Lead Auditor');
                                    if (!hasLead) { toast.error('Please assign at least one Lead Auditor.'); return; }
                                    const hasEmptyName = auditors.some(a => !a.name.trim());
                                    if (hasEmptyName) { toast.error('Please enter names for all auditors.'); return; }
                                    if (!prepDoc1) { toast.error('Please upload at least Document 1 for the client.'); return; }

                                    const prepFilesArray = [];
                                    if (prepDoc1) prepFilesArray.push(prepDoc1);
                                    if (prepDoc2) prepFilesArray.push(prepDoc2);
                                    if (prepDoc3) prepFilesArray.push(prepDoc3);

                                    const proceedWithSchedule = () => {
                                      setConfirmModal({
                                        open: true,
                                        title: 'Confirm Audit Schedule',
                                        message: 'Are you sure you want to assign these auditors and finalize the schedule? This action will notify the client.',
                                        onConfirm: () => {
                                          setConfirmModal({ open: false });
                                          submitStep(6, 2, JSON.stringify({ auditors }), null, { prepFiles: prepFilesArray });
                                        }
                                      });
                                    };

                                    proceedWithSchedule();
                                  }}
                                  disabled={saving || auditors.length === 0}
                                >
                                  {saving ? <Loader2 className="spin" size={14} /> : <CheckCircle size={14} />}
                                  Assign Auditors & Schedule Audit
                                </button>
                              ) : (
                                <NoPermissionView privilege="Audit Manager" />
                              )}
                            </>
                          )}
                        </div>
                      )}
                      {sub.type === 'confirm' && (
                        (hasPrivilege('Audit Manager') || hasPrivilege('Auditor')) ? (
                          sub.id === 5 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              {(() => {
                                const hasCorrectionFiles = Boolean(
                                  Array.isArray(processData?.audit?.ncCorrectionFile)
                                    ? processData.audit.ncCorrectionFile.filter(Boolean).length > 0
                                    : processData?.audit?.ncCorrectionFile
                                );
                                const isNcAlreadyClosed = Boolean(processData?.audit?.ncClosedAt || auditSubStep >= 5);

                                if (isNcAlreadyClosed) {
                                  return (
                                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '16px', borderRadius: '8px' }}>
                                      <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#166534', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <CheckCircle size={15} /> NC Report Closed
                                      </p>
                                      {processData?.audit?.ncClosedAt && (
                                        <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#15803d' }}>
                                          Closed on {new Date(processData.audit.ncClosedAt).toLocaleString()}
                                        </p>
                                      )}
                                      {hasCorrectionFiles && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                          {Array.isArray(processData.audit.ncCorrectionFile) ? (
                                            processData.audit.ncCorrectionFile.filter(Boolean).map((fileUrl, idx) => (
                                              <a key={idx} href={resolveUrl(fileUrl)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                                <FileText size={16} /> View Corrected Action Doc #{idx + 1}
                                              </a>
                                            ))
                                          ) : (
                                            <a href={resolveUrl(processData.audit.ncCorrectionFile)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                              <FileText size={16} /> View Corrected Action
                                            </a>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                }

                                if (hasCorrectionFiles) {
                                  return (
                                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '16px', borderRadius: '8px' }}>
                                      <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#166534', fontWeight: 600 }}>Client submitted corrected actions.</p>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                                        {Array.isArray(processData.audit.ncCorrectionFile) ? (
                                          processData.audit.ncCorrectionFile.filter(Boolean).map((fileUrl, idx) => (
                                            <a key={idx} href={resolveUrl(fileUrl)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                              <FileText size={16} /> View Corrected Action Doc #{idx + 1}
                                            </a>
                                          ))
                                        ) : (
                                          <a href={resolveUrl(processData.audit.ncCorrectionFile)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                            <FileText size={16} /> View Corrected Action
                                          </a>
                                        )}
                                      </div>
                                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                                        <button
                                          onClick={() => { setNcRejectReason(''); setNcRejectFiles([]); setNcRejectModal({ open: true }); }}
                                          disabled={saving}
                                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px', border: '1.5px solid #fca5a5', background: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: '13px', cursor: 'pointer', transition: 'all 0.15s' }}
                                        >
                                          <XCircle size={15} /> Reject Corrections
                                        </button>
                                        <button className="action-btn-primary sm" onClick={() => setConfirmModal({
                                          open: true,
                                          title: 'Mark NC as Closed',
                                          message: 'The client has submitted corrected actions. Are you sure you want to mark the NC as closed?',
                                          onConfirm: () => { setConfirmModal({ open: false }); submitStep(6, sub.id); }
                                        })} disabled={saving}>
                                          {saving ? <Loader2 className="spin" size={14} /> : <CheckCircle size={14} />}
                                          Mark NC as Closed
                                        </button>
                                      </div>
                                    </div>
                                  );
                                }

                                return (
                                  <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', padding: '16px', borderRadius: '8px' }}>
                                    {processData?.audit?.ncRejectReason && (
                                      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '12px', borderRadius: '6px', marginBottom: '12px' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#991b1b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                          <XCircle size={14} /> Corrections were rejected — waiting for client to re-upload.
                                        </p>
                                        <p style={{ margin: 0, fontSize: '12px', color: '#b91c1c' }}>Reason given: <em>{processData.audit.ncRejectReason}</em></p>
                                        {processData.audit.ncRejectFiles && processData.audit.ncRejectFiles.length > 0 && (
                                          <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                            {processData.audit.ncRejectFiles.map((fUrl, idx) => (
                                              <a key={idx} href={resolveUrl(fUrl)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#991b1b', textDecoration: 'underline' }}>
                                                <FileText size={12} /> View Attached Doc #{idx + 1}
                                              </a>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#92400e', fontWeight: 600 }}>Waiting for client to submit CAPA / NC correction...</p>
                                    <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#b45309' }}>NC cannot be closed until the client uploads a CAPA / NC correction document.</p>
                                    {processData?.audit?.ncReminderSentAt && (
                                      <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#b45309' }}>Last reminder sent: {new Date(processData.audit.ncReminderSentAt).toLocaleString()}</p>
                                    )}
                                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                      <button className="action-btn-secondary sm" onClick={() => setConfirmModal({
                                        open: true,
                                        title: 'Send NC Correction Reminder',
                                        message: 'This will send an email to the client reminding them to submit their NC Correction document. Proceed?',
                                        onConfirm: () => { setConfirmModal({ open: false }); handleRemindNcCorrection(); }
                                      })} disabled={saving}>
                                        {saving ? <Loader2 className="spin" size={14} /> : <Bell size={14} />}
                                        Remind Client
                                      </button>
                                      <button
                                        className="action-btn-primary sm"
                                        disabled
                                        title="NC cannot be closed until the client uploads their CAPA / NC correction document"
                                        style={{ opacity: 0.55, cursor: 'not-allowed' }}
                                      >
                                        <Lock size={14} />
                                        Mark NC as Closed (Requires CAPA)
                                      </button>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            <button className="action-btn-primary sm" onClick={() => setConfirmModal({
                              open: true,
                              title: 'Confirm Audit Completed',
                              message: 'Are you sure you want to mark this audit session as Audited? This will advance the certification process.',
                              onConfirm: () => { setConfirmModal({ open: false }); submitStep(6, sub.id); }
                            })} disabled={saving}>
                              {saving ? <Loader2 className="spin" size={14} /> : <CheckCircle size={14} />}
                              Mark as Audited
                            </button>
                          )
                        ) : (
                          <NoPermissionView privilege="Audit Manager" />
                        )
                      )}

                      {sub.type === 'upload' && sub.id === 4 && (
                        <>
                          <div className="upload-area sm" onClick={() => document.getElementById(`audit-upload-${sub.id}`).click()}>
                            <Upload size={20} color="#9ca3af" />
                            <p>{ncReportFile?.name || 'Click to select NC file'}</p>
                          </div>
                          <input
                            id={`audit-upload-${sub.id}`}
                            type="file"
                            hidden
                            accept=".pdf,.doc,.docx"
                            onChange={e => {
                              const file = e.target.files[0];
                              if (file && file.size > 20 * 1024 * 1024) {
                                toast.error(`File "${file.name}" exceeds the 20MB size limit.`);
                                e.target.value = "";
                                return;
                              }
                              setNcReportFile(file);
                            }}
                          />
                          {(hasPrivilege('Audit Manager') || hasPrivilege('Auditor')) ? (
                            <button
                              className="action-btn-primary sm"
                              onClick={() => {
                                if (!ncReportFile) return;
                                setConfirmModal({
                                  open: true,
                                  title: 'Upload NC Report',
                                  message: `Are you sure you want to upload this Non-Conformance (NC) report? This will flag the application as NC and notify the client.`,
                                  onConfirm: () => { setConfirmModal({ open: false }); submitStep(6, 4, null, ncReportFile); }
                                });
                              }}
                              disabled={saving || !ncReportFile}
                            >
                              {saving ? <Loader2 className="spin" size={14} /> : <Upload size={14} />}
                              Upload NC Report
                            </button>
                          ) : (
                            <NoPermissionView privilege="Audit Manager" />
                          )}

                          {processData?.audit?.ncCorrectionFile && (
                            <div style={{ marginTop: '16px', padding: '12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px' }}>
                              <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#166534', fontWeight: 600 }}>Client submitted corrected action(s).</p>
                              {Array.isArray(processData.audit.ncCorrectionFile) ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  {processData.audit.ncCorrectionFile.map((fileUrl, idx) => (
                                    <a key={idx} href={resolveUrl(fileUrl)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                      <FileText size={16} /> View Correction #{idx + 1}
                                    </a>
                                  ))}
                                </div>
                              ) : (
                                <a href={resolveUrl(processData.audit.ncCorrectionFile)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#15803d', textDecoration: 'underline', fontWeight: 500 }}>
                                  <FileText size={16} /> View Corrected Action
                                </a>
                              )}
                            </div>
                          )}
                        </>

                      )}
                    </div>
                  )}

                  {/* Completed state */}
                  {subCompleted && activeAuditSubStep !== sub.id && (
                    <div className="substep-completed" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span style={{ color: '#15803d', fontSize: '13px' }}>
                        ✓ Completed
                        {sub.id === 1 && processData?.audit?.scheduledDate
                          ? ` — ${new Date(processData.audit.scheduledDate).toLocaleDateString()}${processData.audit.scheduledToDate && processData.audit.scheduledDate !== processData.audit.scheduledToDate ? ` to ${new Date(processData.audit.scheduledToDate).toLocaleDateString()}` : ''}${processData.audit.scheduledTime ? ` at ${processData.audit.scheduledTime}` : ''}`
                          : ''}
                        {sub.id === 2 && processData?.audit?.auditors && processData.audit.auditors.length > 0
                          ? ` — ${processData.audit.auditors.length} auditor(s) assigned`
                          : ''}
                      </span>
                      {sub.id === 4 && processData?.audit?.ncReportFile && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <a href={resolveUrl(processData.audit.ncReportFile)} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                            <FileText size={14} /> View Uploaded NC Report
                          </a>
                          {processData?.audit?.ncCorrectionFile && (
                            Array.isArray(processData.audit.ncCorrectionFile) ? (
                              processData.audit.ncCorrectionFile.map((file, idx) => (
                                <a key={idx} href={resolveUrl(file)} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#15803d', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                                  <FileText size={14} /> View Corrected Action {idx + 1}
                                </a>
                              ))
                            ) : (
                              <a href={resolveUrl(processData.audit.ncCorrectionFile)} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#15803d', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                                <FileText size={14} /> View Corrected Action
                              </a>
                            )
                          )}
                        </div>
                      )}
                      {sub.id === 5 && processData?.audit?.ncCorrectionFile && (
                        Array.isArray(processData.audit.ncCorrectionFile) ? (
                          processData.audit.ncCorrectionFile.map((file, idx) => (
                            <a key={idx} href={resolveUrl(file)} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#15803d', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content', marginTop: '4px' }}>
                              <FileText size={14} /> View Corrected Action {idx + 1}
                            </a>
                          ))
                        ) : (
                          <a href={resolveUrl(processData.audit.ncCorrectionFile)} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#15803d', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content', marginTop: '4px' }}>
                            <FileText size={14} /> View Corrected Action
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (step.id === 7) {
      if (processData?.shariaBoardSentAt) return <CompletedPanel label="Logsheet Created" timestamp={processData?.shariaBoardSentAt} />;
      return (
        <div className="action-panel">
          <h2>Initiate Shari'a Logsheet</h2>
          {processData?.shariaLogsheetRejectReason && (
            <div className="mb-6 bg-red-50 p-4 rounded-xl border border-red-100 flex gap-3 text-left">
              <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-red-800">Previous Logsheet Rejected by Shari'a Board</p>
                <p className="text-xs text-red-700 mt-1 leading-relaxed">
                  Reason: {processData.shariaLogsheetRejectReason}
                </p>
              </div>
            </div>
          )}
          <p>Create a formal logsheet to be sent to the Shari'a Board for endorsement.</p>
          {(hasPrivilege('Audit Manager') || hasPrivilege('Auditor')) ? (
            <button className="action-btn-primary" onClick={handleOpenLogsheetModal} disabled={saving}>
              <FileText size={16} />
              {processData?.shariaLogsheetRejectReason ? 'Recreate Logsheet' : 'Create Logsheet'}
            </button>
          ) : (
            <NoPermissionView privilege="Audit Manager or Auditor" />
          )}
        </div>
      );
    }

    if (step.id === 8) {
      const isComplete = application?.processStep > 8;
      if (isComplete) return <CompletedPanel label="Shari'a Board Endorsed" timestamp={processData?.certificationApprovedAt} />;
      return (
        <div className="action-panel">
          <h2>Shari'a Board Review</h2>
          <div className="mb-6 bg-amber-50 p-4 rounded-xl border border-amber-100 flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 leading-relaxed">
              This application is currently with the Shari'a Board. Every board member must sign the logsheet before certification is successful.
            </p>
          </div>
          <p>Status: <strong>{processData?.shariaBoardApprovedAt ? 'Board Endorsed, Pending Final Success Marker' : 'Awaiting Board Signatures'}</strong></p>
          <div style={{ marginTop: '16px' }}>
            <button className="action-btn-primary sm" onClick={() => navigate('/sharia-board')} style={{ width: 'auto' }}>
              <Award size={16} />
              Go to Shari'a Board Page
            </button>
          </div>
        </div>
      );
    }

    if (step.id === 9) {
      if (application?.processStep > 9) return <CompletedPanel label="Application Successful" timestamp={processData?.certificationApprovedAt} />;
      return (
        <div className="action-panel">
          <h2>Application Successful</h2>
          <div className="mb-6 bg-green-50 p-4 rounded-xl border border-green-100 flex gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <p className="text-xs text-green-800 leading-relaxed">
              The Shari'a Board has endorsed this application. You can now proceed to issue the certificate.
            </p>
          </div>
          <p>Approval received on: <strong>{processData?.certificationApprovedAt ? new Date(processData.certificationApprovedAt).toLocaleDateString() : 'N/A'}</strong></p>
          {hasPrivilege('Audit Manager') ? (
            <button className="action-btn-primary" onClick={() => submitStep(9)} disabled={saving}>
              {saving ? <Loader2 className="spin" size={16} /> : <Award size={16} />}
              {saving ? 'Processing...' : 'Confirm for Processing'}
            </button>
          ) : (
            <NoPermissionView privilege="Audit Manager" />
          )}
        </div>
      );
    }

    if (step.id === 10) {
      if (application?.status === 'Issued' && !isReuploadingCert) {
        return (
          <CompletedPanel label="Certificate Issued" timestamp={processData?.issuedAt}>
            <div style={{ marginTop: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {(application.processData?.certificateFiles || []).map((cp, idx) => (
                <button
                  key={`cert-${idx}`}
                  className="action-btn-primary"
                  onClick={() => handleDownloadCertificate(cp)}
                  style={{ width: 'auto', padding: '10px 24px' }}
                >
                  <Download size={18} />
                  Download Certificate {application.processData?.certificateFiles?.length > 1 ? idx + 1 : ''}
                </button>
              ))}
              {application.processData?.labelFiles?.map((lp, idx) => (
                <button
                  key={`label-${idx}`}
                  className="action-btn-secondary"
                  onClick={() => handleDownloadLabel(idx)}
                  style={{ width: 'auto', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', background: '#f3f4f6', color: '#374151', borderRadius: '8px', fontWeight: 500, border: '1px solid #d1d5db', cursor: 'pointer' }}
                >
                  <Download size={18} />
                  Download Label Order {idx + 1}
                </button>
              ))}
              {isCertInactive ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#991b1b', fontSize: '13px', fontWeight: 500 }}>
                  <AlertCircle size={16} />
                  Certificate is Inactive (Reupload Disabled)
                </div>
              ) : (
                hasPrivilege('Certificate Officer') && (
                  <button
                    type="button"
                    className="action-btn-secondary"
                    onClick={handleStartReuploadCert}
                    style={{
                      width: 'auto',
                      padding: '10px 24px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: '#ecfdf5',
                      color: '#065f46',
                      borderColor: '#a7f3d0',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Upload size={18} />
                    Reupload Certificate
                  </button>
                )
              )}
            </div>
          </CompletedPanel>
        );
      }

      if (isCertInactive) {
        return (
          <div className="action-panel">
            <h2>Certificate Inactive</h2>
            <div className="mb-6 bg-red-50 p-4 rounded-xl border border-red-100 flex gap-3 text-left">
              <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800">Reupload Disabled</p>
                <p className="text-xs text-red-700 mt-1">This certificate has an Inactive status and cannot be reuploaded or updated.</p>
              </div>
            </div>
            <button
              type="button"
              className="action-btn-secondary"
              onClick={() => setIsReuploadingCert(false)}
              style={{ width: 'auto', padding: '10px 24px' }}
            >
              Back
            </button>
          </div>
        );
      }
      return (
        <div className="action-panel">
          <h2>{application?.status === 'Issued' ? 'Reupload / Update Certificate' : 'Issue Certificate'}</h2>
          <p>
            {application?.status === 'Issued'
              ? 'Update the certificate details or upload a new certificate document to replace the old certificate.'
              : 'Please enter the certificate details and upload the final document. This will complete the certification process.'}
          </p>

          <div className="details-grid" style={{ marginTop: '20px', gap: '20px' }}>
            <div className="details-card" style={{ padding: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'block' }}>
                    Certificate Number
                  </label>
                  <input
                    type="text"
                    value={certNumber}
                    onChange={e => setCertNumber(e.target.value)}
                    placeholder="Enter certificate number"
                    className="form-input"
                    disabled={!hasPrivilege('Certificate Officer')}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'block' }}>
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={certExpiryDate}
                    onChange={e => setCertExpiryDate(e.target.value)}
                    className="form-input"
                    disabled={!hasPrivilege('Certificate Officer')}
                  />
                </div>
              </div>
            </div>

            <div className="details-card" style={{ padding: '20px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'block' }}>
                Certificate Document (Final PDF or Image)
              </label>
              <div className="upload-area" onClick={() => hasPrivilege('Certificate Officer') && document.getElementById('cert-upload').click()} style={{ minHeight: '120px', cursor: hasPrivilege('Certificate Officer') ? 'pointer' : 'not-allowed' }}>
                <Upload size={24} color="#9ca3af" />
                <p style={{ fontSize: '13px', margin: '8px 0' }}>
                  {certFiles.length > 0
                    ? `${certFiles.length} file(s) selected`
                    : (application?.status === 'Issued' && application.processData?.certificateFiles?.length > 0
                        ? `${application.processData.certificateFiles.length} current certificate file(s). Click to choose new file(s)`
                        : 'Click to select certificate file(s)')}
                </p>
                {certFiles.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#1e40af', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '5px' }}>
                      {certFiles.map((f, i) => <span key={i} className="bg-blue-50 px-2 py-0.5 rounded border border-blue-100">{f.name}</span>)}
                    </div>
                    {application?.status === 'Issued' && application.processData?.certificateFiles?.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCertFiles([]);
                          const input = document.getElementById('cert-upload');
                          if (input) input.value = '';
                        }}
                        style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '11px', textDecoration: 'underline', cursor: 'pointer' }}
                      >
                        Clear selection & keep existing file(s)
                      </button>
                    )}
                  </div>
                ) : (
                  application?.status === 'Issued' && application.processData?.certificateFiles?.length > 0 && (
                    <div style={{ fontSize: '11px', color: '#15803d', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '5px' }}>
                      {application.processData.certificateFiles.map((f, i) => (
                        <span key={i} style={{ background: '#f0fdf4', padding: '2px 8px', borderRadius: '4px', border: '1px solid #bbf7d0' }}>
                          Current: {typeof f === 'string' ? f.split('/').pop() : `File ${i + 1}`}
                        </span>
                      ))}
                    </div>
                  )
                )}
                <span style={{ fontSize: '11px', color: '#6b7280' }}>PDF, PNG, JPG files supported (Can select multiple)</span>
              </div>
              <input
                type="file"
                id="cert-upload"
                hidden
                multiple
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={e => {
                  if (e.target.files) {
                    const files = Array.from(e.target.files);
                    const oversized = files.find(f => f.size > 20 * 1024 * 1024);
                    if (oversized) {
                      toast.error(`File "${oversized.name}" exceeds the 20MB size limit.`);
                      e.target.value = "";
                      return;
                    }
                    setCertFiles(files);
                  }
                }}
              />
            </div>

            <div className="details-card" style={{ padding: '20px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'block' }}>
                Product Label (Optional)
              </label>
              <div className="upload-area" onClick={() => hasPrivilege('Certificate Officer') && document.getElementById('label-upload').click()} style={{ minHeight: '120px', cursor: hasPrivilege('Certificate Officer') ? 'pointer' : 'not-allowed' }}>
                <Upload size={24} color="#9ca3af" />
                <p style={{ fontSize: '13px', margin: '8px 0' }}>
                  {certLabelFiles.length > 0
                    ? `${certLabelFiles.length} label file(s) selected`
                    : (application?.status === 'Issued' && application.processData?.labelFiles?.length > 0
                        ? `${application.processData.labelFiles.length} current label file(s). Click to choose new file(s)`
                        : 'Click to select label file(s)')}
                </p>
                {certLabelFiles.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#1e40af', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '5px' }}>
                      {certLabelFiles.map((f, i) => <span key={i} className="bg-blue-50 px-2 py-0.5 rounded border border-blue-100">{f.name}</span>)}
                    </div>
                    {application?.status === 'Issued' && application.processData?.labelFiles?.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCertLabelFiles([]);
                          const input = document.getElementById('label-upload');
                          if (input) input.value = '';
                        }}
                        style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '11px', textDecoration: 'underline', cursor: 'pointer' }}
                      >
                        Clear selection & keep existing label(s)
                      </button>
                    )}
                  </div>
                ) : (
                  application?.status === 'Issued' && application.processData?.labelFiles?.length > 0 && (
                    <div style={{ fontSize: '11px', color: '#15803d', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '5px' }}>
                      {application.processData.labelFiles.map((f, i) => (
                        <span key={i} style={{ background: '#f0fdf4', padding: '2px 8px', borderRadius: '4px', border: '1px solid #bbf7d0' }}>
                          Current: {typeof f === 'string' ? f.split('/').pop() : `Label ${i + 1}`}
                        </span>
                      ))}
                    </div>
                  )
                )}
                <span style={{ fontSize: '11px', color: '#6b7280' }}>PDF, PNG, JPG files supported (Select multiple if needed)</span>
              </div>
              <input
                type="file"
                id="label-upload"
                hidden
                multiple
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={e => {
                  const files = Array.from(e.target.files);
                  const oversized = files.find(f => f.size > 20 * 1024 * 1024);
                  if (oversized) {
                    toast.error(`File "${oversized.name}" exceeds the 20MB size limit.`);
                    e.target.value = "";
                    return;
                  }
                  setCertLabelFiles(files);
                }}
              />
            </div>
          </div>

          {hasPrivilege('Certificate Officer') ? (
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
              {application?.status === 'Issued' && (
                <button
                  type="button"
                  className="action-btn-secondary"
                  onClick={() => setIsReuploadingCert(false)}
                  style={{ width: 'auto', padding: '10px 24px' }}
                >
                  Cancel
                </button>
              )}
              <button
                className="action-btn-primary success"
                onClick={handleIssueCertificate}
                disabled={saving || (!certFiles.length && (!application?.processData?.certificateFiles || application?.processData?.certificateFiles.length === 0)) || !certExpiryDate || !certNumber}
                style={{ width: 'auto', minWidth: '220px' }}
              >
                {saving ? <Loader2 className="spin" size={16} /> : <Award size={16} />}
                {saving
                  ? (application?.status === 'Issued' ? 'Updating Certificate...' : 'Issuing Certificate...')
                  : (application?.status === 'Issued' ? 'Update Certificate' : 'Complete Issue Certificate')}
              </button>
            </div>
          ) : (
            <div style={{ marginTop: '24px' }}>
              <NoPermissionView privilege="Certificate Officer" />
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <Loader2 className="spin" size={32} color="#00853b" />
      </div>
    );
  }

  return (
    <div className="process-page">
      {/* Header */}
      <div className="process-header">
        <button className="back-button" onClick={() => navigate('/applications')}>
          <ArrowLeft size={18} /> Back to Applications
        </button>
        <div>
          <h1>Application Processing</h1>
          <p>#{application?.applicationNumber} — {application?.company?.companyName}</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="header-badge" style={{ backgroundColor: getStatusColor(application?.status) + '20', color: getStatusColor(application?.status), border: `1px solid ${getStatusColor(application?.status)}40` }}>
            {application?.status}
          </div>
          {application?.editRequest?.status === 'approved' ? (
            <button
              type="button"
              onClick={() => setShowAdminEditModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00853b] text-white hover:bg-green-700 text-xs font-semibold cursor-pointer"
            >
              <Edit3 size={14} /> Edit Application
            </button>
          ) : application?.editRequest?.status === 'pending' ? (
            <button
              type="button"
              onClick={() => setShowRequestEditModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs font-semibold cursor-pointer"
            >
              <Clock size={14} /> Edit Request Pending
            </button>
          ) : application?.status !== 'Rejected' ? (
            <button
              type="button"
              onClick={() => setShowRequestEditModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-xs font-semibold cursor-pointer"
            >
              <Edit3 size={14} /> Request Edit
            </button>
          ) : null}
        </div>
      </div>

      {/* Stepper */}
      <div className="stepper-card">
        {/* Row 1: Steps 1–5 */}
        <div className="stepper-row">
          {ROW_ONE.map(step => (
            <StepBar
              key={step.id}
              step={step}
              currentStep={currentStep}
              isCompleted={isStepCompleted(step.id)}
              isActive={isStepActive(step.id)}
              onClick={handleStepClick}
            />
          ))}
        </div>
        {/* Row 2: Steps 6–9 */}
        <div className="stepper-row" style={{ marginTop: '48px' }}>
          {ROW_TWO.map(step => (
            <StepBar
              key={step.id}
              step={step}
              currentStep={currentStep}
              isCompleted={isStepCompleted(step.id)}
              isActive={isStepActive(step.id)}
              onClick={handleStepClick}
            />
          ))}
        </div>
      </div>

      {/* Action Panel */}
      {renderActionPanel()}

      {/* Logsheet Modal */}
      {showLogsheetModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-[9999]" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 9999 }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden" style={{ backgroundColor: 'white', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', width: '100%', maxWidth: '512px', overflow: 'hidden' }}>
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center" style={{ padding: '24px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Create Shari'a Logsheet</h3>
              <button onClick={() => setShowLogsheetModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><XCircle size={20} /></button>
            </div>

            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>Company Name</label>
                <input
                  type="text"
                  value={logsheetData.companyName}
                  onChange={e => setLogsheetData({ ...logsheetData, companyName: e.target.value })}
                  className="form-input"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>Company Email</label>
                <input
                  type="email"
                  value={logsheetData.companyEmail}
                  onChange={e => setLogsheetData({ ...logsheetData, companyEmail: e.target.value })}
                  className="form-input"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>
                  Audit Report (PDF/Doc) <span style={{ color: '#ef4444' }}>*</span>
                </label>
                {logsheetData.existingAuditReport && !logsheetData.auditReportFile ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <FileText size={18} className="text-[#00853b] shrink-0" />
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {logsheetData.existingAuditReport.split('/').pop() || 'NC Report (Attached from Audit)'}
                        </p>
                        <a
                          href={resolveUrl(logsheetData.existingAuditReport)}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'underline' }}
                        >
                          Preview Attached Report
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Cancel and reupload another report"
                      onClick={() => setLogsheetData(prev => ({ ...prev, existingAuditReport: '' }))}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fee2e2', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', color: '#dc2626', fontWeight: 600, fontSize: '12px', flexShrink: 0, marginLeft: '8px' }}
                    >
                      <X size={14} /> Remove / Reupload
                    </button>
                  </div>
                ) : logsheetData.auditReportFile ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <FileCheck size={18} className="text-green-600 shrink-0" />
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#166534', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {logsheetData.auditReportFile.name}
                        </p>
                        <p style={{ margin: 0, fontSize: '11px', color: '#15803d' }}>
                          {(logsheetData.auditReportFile.size / 1024 / 1024).toFixed(2)} MB • Ready to upload
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Cancel selected file"
                      onClick={() => setLogsheetData(prev => ({ ...prev, auditReportFile: null }))}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fee2e2', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', color: '#dc2626', fontWeight: 600, fontSize: '12px', flexShrink: 0, marginLeft: '8px' }}
                    >
                      <X size={14} /> Cancel
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <input
                      type="file"
                      onChange={e => {
                        const file = e.target.files[0];
                        if (file && file.size > MAX_FILE_SIZE_BYTES) {
                          toast.error(`File exceeds ${MAX_FILE_SIZE_MB}MB limit`);
                          e.target.value = '';
                          return;
                        }
                        setLogsheetData(prev => ({ ...prev, auditReportFile: file }));
                      }}
                      accept=".pdf,.doc,.docx"
                      style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '13px' }}
                    />
                    {(processData?.audit?.ncReport || processData?.audit?.ncReportFile) && (
                      <button
                        type="button"
                        onClick={() => setLogsheetData(prev => ({
                          ...prev,
                          existingAuditReport: processData?.audit?.ncReport || processData?.audit?.ncReportFile || ''
                        }))}
                        style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: '#2563eb', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                      >
                        ↺ Restore NC report from audit session
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>Lab Results (Optional, Any format) <span style={{ fontWeight: 400, color: '#9ca3af' }}>— max 20MB</span></label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input
                    type="file"
                    onChange={e => {
                      const file = e.target.files[0];
                      if (file && file.size > 20 * 1024 * 1024) { toast.error('File exceeds 20MB limit'); e.target.value = ''; return; }
                      setLogsheetData({ ...logsheetData, labResultFile: file });
                    }}
                    style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '8px' }}
                  />
                  {logsheetData.labResultFile && <p className="text-xs text-green-600">Selected: {logsheetData.labResultFile.name}</p>}
                </div>
              </div>

              {/* Additional Documents & Corrective Actions */}
              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '6px' }}>
                  Additional Documents & Corrective Actions <span style={{ fontWeight: 400, color: '#9ca3af' }}>— optional, each max 20MB</span>
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* Client-uploaded corrective actions pre-filled */}
                  {logsheetData.existingAdditionalDocs?.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '4px' }}>
                      <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                        Client Corrective Actions (Attached from Audit):
                      </p>
                      {logsheetData.existingAdditionalDocs.map((doc, idx) => (
                        <div key={doc.id || idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <FileCheck size={16} className="text-green-600 shrink-0" />
                            <div style={{ minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: '#166534', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {doc.name || `Corrective Action Doc #${idx + 1}`}
                              </p>
                              <a
                                href={resolveUrl(doc.url)}
                                target="_blank"
                                rel="noreferrer"
                                style={{ fontSize: '11px', color: '#15803d', textDecoration: 'underline' }}
                              >
                                Preview Document
                              </a>
                            </div>
                          </div>
                          <button
                            type="button"
                            title="Remove this attachment"
                            onClick={() => {
                              setLogsheetData(prev => ({
                                ...prev,
                                existingAdditionalDocs: prev.existingAdditionalDocs.filter((_, i) => i !== idx)
                              }));
                            }}
                            style={{ background: '#fee2e2', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#dc2626', fontWeight: 700, fontSize: '12px', flexShrink: 0, marginLeft: '8px' }}
                          >
                            ✕ Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Admin uploaded additional files */}
                  {logsheetData.additionalDocFiles.map((doc, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="file"
                        onChange={e => {
                          const file = e.target.files[0];
                          if (file && file.size > 20 * 1024 * 1024) { toast.error(`File "${file.name}" exceeds 20MB limit`); e.target.value = ''; return; }
                          const updated = [...logsheetData.additionalDocFiles];
                          updated[idx] = file;
                          setLogsheetData({ ...logsheetData, additionalDocFiles: updated });
                        }}
                        style={{ flex: 1, padding: '8px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '13px' }}
                      />
                      <button
                        type="button"
                        title="Remove document field"
                        onClick={() => {
                          const updated = logsheetData.additionalDocFiles.filter((_, i) => i !== idx);
                          setLogsheetData({ ...logsheetData, additionalDocFiles: updated });
                        }}
                        style={{ background: '#fee2e2', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', color: '#dc2626', fontWeight: 700, fontSize: '13px' }}
                      >✕</button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setLogsheetData({ ...logsheetData, additionalDocFiles: [...logsheetData.additionalDocFiles, null] })}
                    style={{ alignSelf: 'flex-start', background: '#f0fdf4', border: '1px dashed #86efac', borderRadius: '8px', padding: '6px 14px', cursor: 'pointer', color: '#16a34a', fontWeight: 600, fontSize: '13px' }}
                  >+ Add Document</button>
                </div>
              </div>

              <div style={{ marginTop: '12px', display: 'flex', gap: '12px' }}>
                <button
                  className="action-btn-primary"
                  onClick={handleCreateLogsheet}
                  disabled={saving}
                  style={{ flex: 1 }}
                >
                  {saving ? 'Creating...' : 'Confirm & Send to Board'}
                </button>
                <button
                  onClick={() => setShowLogsheetModal(false)}
                  style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Refix Audit Date Modal */}
      {showRefixModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'white', borderRadius: '16px', padding: '28px', maxWidth: '480px', width: '100%', boxShadow: '0 25px 50px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: '#e0f2fe', borderRadius: '10px', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Calendar size={20} color="#0284c7" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>Refix Audit Date</h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Update the scheduled session date & time</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRefixModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', marginBottom: '20px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Current Schedule:</span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                {processData?.audit?.scheduledDate ? new Date(processData.audit.scheduledDate).toLocaleDateString() : 'N/A'}
                {processData?.audit?.scheduledToDate && processData.audit.scheduledDate !== processData.audit.scheduledToDate ? ` to ${new Date(processData.audit.scheduledToDate).toLocaleDateString()}` : ''} at {processData?.audit?.scheduledTime || 'N/A'}
              </span>
              {processData?.audit?.auditors && processData.audit.auditors.length > 0 && (
                <span style={{ fontSize: '11px', color: '#0284c7', display: 'block', marginTop: '4px' }}>
                  ℹ {processData.audit.auditors.length} auditor(s) currently assigned. They will automatically receive the updated schedule.
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Start Date <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={refixDate}
                  onChange={(e) => {
                    setRefixDate(e.target.value);
                    if (!refixToDate || refixToDate < e.target.value) {
                      setRefixToDate(e.target.value);
                    }
                  }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Time <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="time"
                  className="form-input"
                  value={refixTime}
                  onChange={(e) => setRefixTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowRefixModal(false)}
                style={{ padding: '9px 18px', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#475569', fontWeight: 600, cursor: 'pointer', fontSize: '13px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRefixSubmit}
                disabled={!refixDate || !refixTime || saving}
                style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: '#0284c7', color: 'white', fontWeight: 700, cursor: (!refixDate || !refixTime || saving) ? 'not-allowed' : 'pointer', fontSize: '13px', opacity: (!refixDate || !refixTime || saving) ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                {saving ? <Loader2 className="spin" size={14} /> : <Calendar size={14} />}
                Refix Date
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Action Modal */}
      {confirmModal.open && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'white', borderRadius: '16px', padding: '28px', maxWidth: '440px', width: '100%', boxShadow: '0 25px 50px rgba(0,0,0,0.15)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ background: '#fef3c7', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertCircle size={22} color="#d97706" />
              </div>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#1e293b' }}>{confirmModal.title}</h3>
            </div>
            <p style={{ color: '#64748b', fontSize: '14px', lineHeight: '1.6', margin: '0 0 24px 0' }}>{confirmModal.message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setConfirmModal({ open: false })}
                style={{ padding: '9px 20px', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#374151', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}
              >
                Cancel
              </button>
              <button
                onClick={confirmModal.onConfirm}
                style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: '#00853b', color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: '14px' }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
      {/* NC Correction Reject Modal */}
      {ncRejectModal.open && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'white', borderRadius: '20px', padding: '32px', maxWidth: '540px', width: '100%', boxShadow: '0 32px 64px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '8px' }}>
              <div style={{ background: '#fef2f2', borderRadius: '12px', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <XCircle size={24} color="#dc2626" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#111827' }}>Reject NC Corrections</h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>Client will be notified and prompted to re-upload</p>
              </div>
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid #f3f4f6', margin: '20px 0' }} />

            {/* Rejection Reason */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#374151', marginBottom: '8px' }}>
                Rejection Reason <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <textarea
                value={ncRejectReason}
                onChange={(e) => setNcRejectReason(e.target.value)}
                rows={4}
                placeholder="e.g. The corrective actions provided are insufficient. Please provide more detailed documentary evidence of the corrective measures taken..."
                style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1.5px solid #e5e7eb', fontSize: '14px', resize: 'vertical', outline: 'none', boxSizing: 'border-box', lineHeight: '1.6', color: '#1f2937', transition: 'border 0.15s' }}
                onFocus={e => e.target.style.borderColor = '#dc2626'}
                onBlur={e => e.target.style.borderColor = '#e5e7eb'}
              />
            </div>

            {/* File Attachments */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#374151', marginBottom: '8px' }}>
                Attach Supporting Documents <span style={{ fontSize: '12px', color: '#9ca3af', fontWeight: 400 }}>(optional, multiple allowed)</span>
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {ncRejectFiles.map((file, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <FileText size={16} color="#6b7280" style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const selected = e.target.files[0];
                          if (selected) {
                            setNcRejectFiles(prev => { const updated = [...prev]; updated[i] = selected; return updated; });
                          }
                        }}
                        style={{ fontSize: '13px', width: '100%' }}
                      />
                      {file && <p style={{ margin: '3px 0 0 0', fontSize: '11px', color: '#6b7280' }}>{(file.size / 1024).toFixed(1)} KB</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNcRejectFiles(prev => prev.filter((_, idx) => idx !== i))}
                      style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', flexShrink: 0 }}
                      title="Remove"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setNcRejectFiles(prev => [...prev, null])}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: '1.5px dashed #d1d5db', background: 'transparent', color: '#6b7280', fontSize: '13px', cursor: 'pointer', fontWeight: 500, width: 'fit-content' }}
                >
                  <Upload size={14} /> Add Document
                </button>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => { setNcRejectModal({ open: false }); setNcRejectFiles([]); setNcRejectReason(''); }}
                style={{ padding: '10px 22px', borderRadius: '10px', border: '1.5px solid #e5e7eb', background: 'white', color: '#374151', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}
              >
                Cancel
              </button>
              <button
                disabled={!ncRejectReason.trim() || saving}
                onClick={async () => {
                  if (!ncRejectReason.trim()) { toast.error('Please enter a rejection reason.'); return; }
                  const validFiles = ncRejectFiles.filter(Boolean);
                  setNcRejectModal({ open: false });
                  submitStep(6, 5, JSON.stringify({ action: 'rejectNc', rejectReason: ncRejectReason.trim() }), null, { ncRejectFilesList: validFiles });
                }}
                style={{ padding: '10px 22px', borderRadius: '10px', border: 'none', background: '#dc2626', color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: '14px', opacity: (!ncRejectReason.trim() || saving) ? 0.55 : 1, display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <XCircle size={16} />
                {saving ? 'Sending...' : 'Send Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      <RequestEditModal
        isOpen={showRequestEditModal}
        application={application}
        onClose={() => setShowRequestEditModal(false)}
        onSuccess={() => fetchApplication()}
      />

      <AdminEditApplicationModal
        isOpen={showAdminEditModal}
        application={application}
        initialProducts={appProducts}
        onClose={() => setShowAdminEditModal(false)}
        onSuccess={() => fetchApplication()}
      />
    </div>
  );
}

function CompletedPanel({ label, timestamp, children }) {
  return (
    <div className="action-panel completed">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
        <CheckCircle size={28} color="#22c55e" fill="#22c55e" />
        <div>
          <h2 style={{ marginBottom: 0 }}>{label}</h2>
          {timestamp && <p style={{ color: '#6b7280', fontSize: '13px', marginTop: '4px' }}>Completed: {new Date(timestamp).toLocaleString()}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function getStatusColor(status) {
  const map = {
    'Submitted': '#4361ee', 'Accepted': '#16a34a', 'Issued': '#16a34a',
    'Successful': '#16a34a', 'Rejected': '#dc2626', "With Shari'a Board": '#f59e0b', 'Renewal': '#f59e0b'
  };
  return map[status] || '#6b7280';
}
