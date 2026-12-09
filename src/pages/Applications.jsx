import { useState, useEffect, useRef } from 'react';
import {
  Search,
  Filter,
  Download,
  CheckCircle,
  XCircle,
  Clock,
  ChevronDown,
  Calendar,
  RefreshCw,
  AlertCircle,
  Eye,
  FileText,
  Plus,
  User,
  Building,
  Package,
  Mail,
  Phone,
  Globe,
  File,
  Hash,
  Tag,
  Info,
  ExternalLink,
  FileCheck,
  AlertTriangle,
  Factory,
  MapPin,
  Briefcase,
  Layers,
  Globe2,
  Award,
  CheckSquare,
  Trash2,
  Activity,
  X,
  Edit3
} from 'lucide-react';
import { RequestEditModal, AdminEditApplicationModal } from '../components/ApplicationEditRequestModals';
import { useAll } from '../hooks/useAll';
import { PRODUCT_CATEGORIES } from '../constants/productCategories';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import { useNavigate, useLocation } from 'react-router-dom';
import TableActions from '../components/TableActions';
import { Lock } from 'lucide-react';
import axios from 'axios';

const Applications = () => {
  const { user } = useAuth();
  const hasPrivilege = (priv) => {
    if (user?.role === 'super admin') return true;
    return user?.privileges?.includes(priv);
  };
  const navigate = useNavigate();
  const location = useLocation();
  const controller = new AbortController()
  const [filter, setFilter] = useState({
    company: '',
    dateFrom: '',
    dateTo: '',
    status: '',
  });

  const [activeTab, setActiveTab] = useState('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedApplications, setSelectedApplications] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [activeDetailTab, setActiveDetailTab] = useState('overview');
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [selectedAppProducts, setSelectedAppProducts] = useState([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const companySearchRef = useRef(null);
  const [editRequestModalApp, setEditRequestModalApp] = useState(null);
  const [adminEditModalApp, setAdminEditModalApp] = useState(null);
  const [adminEditModalProducts, setAdminEditModalProducts] = useState([]);

  const openAdminEditModal = async (app) => {
    const appId = app._id || app.id;
    try {
      const token = JSON.parse(localStorage.getItem('accessToken'));
      const [freshApp, prodRes] = await Promise.all([
        getApplicationById(appId),
        fetch(`${import.meta.env.VITE_BASE_URL}/products/admin-all?applicationId=${appId}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ products: [] }))
      ]);
      const targetApp = freshApp || app;
      if (targetApp?.editRequest?.status !== 'approved') {
        toast.error('Client approval is required before editing this application.');
        fetchApplications();
        return;
      }
      setAdminEditModalProducts(prodRes.products || []);
      setAdminEditModalApp(targetApp);
    } catch (error) {
      console.error('Failed to open admin edit modal:', error);
      toast.error('Failed to load application details for editing.');
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (companySearchRef.current && !companySearchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Renewal window toggle (in days). false => 90 days (3 months), true => 180 days (6 months)
  const [showRenewals, setShowRenewals] = useState(() => {
    const stored = localStorage.getItem('renewWindowDays');
    return stored === '180';
  });

  const baseUrl = import.meta.env.VITE_BASE_URL;

  const fetchRenewWindow = async () => {
    try {
      const token = JSON.parse(localStorage.getItem("accessToken"));
      const res = await axios.get(`${baseUrl}/settings/renewWindowDays`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.data && res.data.status === 'success') {
        const val = res.data.data.value;
        setShowRenewals(val === 180);
        localStorage.setItem('renewWindowDays', val.toString());
      }
    } catch (err) {
      console.error("Failed to fetch renew window from server:", err);
    }
  };

  const handleToggleRenewals = async () => {
    const nextVal = !showRenewals;
    setShowRenewals(nextVal);
    localStorage.setItem('renewWindowDays', nextVal ? '180' : '90');

    try {
      const token = JSON.parse(localStorage.getItem("accessToken"));
      await axios.put(`${baseUrl}/settings/renewWindowDays`, {
        value: nextVal ? 180 : 90
      }, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      toast.success(`Renewal window set to ${nextVal ? '6' : '3'} months`);
    } catch (err) {
      console.error("Failed to save renew window setting to server:", err);
      setShowRenewals(!nextVal);
      localStorage.setItem('renewWindowDays', (!nextVal) ? '180' : '90');
      toast.error(err.response?.data?.message || "Failed to update renewal window on server");
    }
  };

  // Reset pagination when filter or tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, activeTab]);

  // Load initial renewal window from backend/localStorage on mount
  useEffect(() => {
    fetchRenewWindow();
  }, []);

  // Set active tab from navigation state (e.g. dashboard click)
  useEffect(() => {
    if (location.state && location.state.activeTab) {
      setActiveTab(location.state.activeTab);
    }
  }, [location.state]);

  const {
    applications,
    isLoading,
    errors,
    fetchApplications,
    acceptApplication,
    rejectApplication,
    deleteApplication,
    getApplicationById,
    addCertificate,
    companies,
    approveProduct
  } = useAll();

  // Fetch applications on component mount
  useEffect(() => {
    fetchApplications();

    return () => controller.abort()
  }, []);

  // Handle refresh
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchApplications();
    setIsRefreshing(false);
  };

  // Handle company search suggestions
  useEffect(() => {
    if (filter.company && filter.company.trim()) {
      const searchTerm = filter.company.toLowerCase().trim();
      const suggestions = (companies || []).filter(c =>
        c.companyName?.toLowerCase().includes(searchTerm) ||
        c.fullName?.toLowerCase().includes(searchTerm) ||
        c.name?.toLowerCase().includes(searchTerm) ||
        c.registrationNo?.toLowerCase().includes(searchTerm) ||
        c.email?.toLowerCase().includes(searchTerm)
      ).map(c => ({
        _id: c._id || c.id || c.registrationNo,
        companyName: c.companyName || c.fullName || c.name,
        registrationNo: c.registrationNo || '',
        email: c.email || ''
      })).slice(0, 8);
      setCompanySuggestions(suggestions);
    } else {
      setCompanySuggestions([]);
    }
  }, [filter.company, companies]);

  const handleCompanySuggestionClick = (companyName) => {
    setFilter({ ...filter, company: companyName });
    setCompanySuggestions([]);
    setShowSuggestions(false);
  };

  // Filter applications
  const filteredApplications = applications.filter(app => {
    // Tab filter — determines whether app passes the current tab
    let passesTab = true;
    switch (activeTab) {
      case 'all':
        passesTab = true;
        break;
      case 'new':
        passesTab = app.status === 'Submitted' || app.status === 'submitted';
        break;
      case 'pending': {
        const isProcessing = !['Issued', 'Rejected', 'Expired'].includes(app.status);
        passesTab = isProcessing;
        break;
      }
      case 'initial':
        passesTab = !app.category?.toLowerCase().includes('renewal') && !app.category?.toLowerCase().includes('ad-on') && app.type !== 'Ad-On';
        break;
      case 'renewal':
        passesTab = app.category?.toLowerCase().includes('renewal') || app.type === 'Renewal';
        break;
      case 'addon':
        passesTab = app.category?.toLowerCase().includes('ad-on') || app.type === 'Ad-On';
        break;
      case 'issued':
        passesTab = app.status === 'issued' || app.status === 'Issued';
        break;
      case 'accepted':
        passesTab = app.status === 'accepted' || app.status === 'Accepted';
        break;
      case 'rejected':
        passesTab = app.status === 'rejected' || app.status === 'Rejected';
        break;
      default:
        passesTab = true;
    }
    if (!passesTab) return false;

    // Company search filter
    if (filter.company && filter.company.trim()) {
      const searchTerm = filter.company.toLowerCase().trim();
      const matchCompanyName = app.companyName?.toLowerCase().includes(searchTerm);
      const matchCompanyObjName = typeof app.company === 'object'
        ? (app.company?.companyName?.toLowerCase().includes(searchTerm) || app.company?.fullName?.toLowerCase().includes(searchTerm))
        : false;

      const rawCompId = typeof app.company === 'string' ? app.company : (app.companyId || app.company?._id || app.company?.id);
      const targetId = rawCompId ? String(rawCompId).toLowerCase().trim() : '';
      const matchedComp = targetId && Array.isArray(companies)
        ? companies.find(c => 
            (c._id && String(c._id).toLowerCase().trim() === targetId) ||
            (c.id && String(c.id).toLowerCase().trim() === targetId) ||
            (c.registrationNo && String(c.registrationNo).toLowerCase().trim() === targetId)
          )
        : null;

      const compName = matchedComp?.companyName ? matchedComp.companyName.toLowerCase() : '';
      const compFullName = matchedComp?.fullName ? matchedComp.fullName.toLowerCase() : '';
      const compRegNo = matchedComp?.registrationNo ? matchedComp.registrationNo.toLowerCase() : '';
      const compEmail = matchedComp?.email ? matchedComp.email.toLowerCase() : '';

      const matches = matchCompanyName || matchCompanyObjName || 
        compName.includes(searchTerm) || compFullName.includes(searchTerm) || 
        compRegNo.includes(searchTerm) || compEmail.includes(searchTerm) ||
        (app.companyId && String(app.companyId).toLowerCase().includes(searchTerm));

      if (!matches) return false;
    }

    // Date range filter (inclusive — dateTo covers the full end day)
    const appDate = app.createdAt ? new Date(app.createdAt) : null;
    if (filter.dateFrom && appDate) {
      const from = new Date(filter.dateFrom);
      from.setHours(0, 0, 0, 0);
      if (appDate < from) return false;
    }
    if (filter.dateTo && appDate) {
      const to = new Date(filter.dateTo);
      to.setHours(23, 59, 59, 999);
      if (appDate > to) return false;
    }

    // Status filter (from the dropdown, independent of tab)
    if (filter.status && app.status?.toLowerCase() !== filter.status.toLowerCase()) return false;

    return true;
  });

  const totalPages = Math.ceil(filteredApplications.length / itemsPerPage) || 1;
  const paginatedApplications = filteredApplications.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const renewWindowDays = showRenewals ? 180 : 90;
  const isExpiringSoon = (daysRemaining) => daysRemaining !== null && daysRemaining <= renewWindowDays && daysRemaining > 0;

  // Format date
  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return 'Unknown';
    }
  };

  // Format date with time
  const formatDateTime = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Unknown';
    }
  };

  // Handle Accept Application
  const handleAcceptApplication = async (appId) => {
    if (!window.confirm("Are you sure you want to accept this application?")) return;
    setIsAcceptingId(appId);
    try {
      const result = await acceptApplication(appId);
      if (result.success) {
        toast.success("Application accepted!");

        // Update local state if modal is open
        if (selectedApplication && selectedApplication.id === appId) {
          setSelectedApplication(prev => ({
            ...prev,
            status: 'accepted'
          }));
        }

        fetchApplications();
      }
    } catch (error) {
      toast.error("Failed to accept application");
      console.log(error);

    } finally {
      setIsAcceptingId(null);
    }
  };

  // Handle Issue Certificate
  const handleIssueCertificate = async (appId) => {
    setIsIssuing(true);
    try {
      const result = await addCertificate(appId);
      console.log(result);

      if (result.success) {
        toast.success("Certificate issued successfully!");

        // Update local state if modal is open
        if (selectedApplication && (selectedApplication.id === appId || selectedApplication._id === appId)) {
          setSelectedApplication(prev => ({
            ...prev,
            status: 'issued',
            certificateId: result.data?.certificate?._id
          }));
        }

        // Refresh applications list to show updated status
        fetchApplications();
      }
    } catch (error) {
      console.error("Issue certificate error:", error);
      toast.error("Failed to issue certificate");
    } finally {
      setIsIssuing(false);
    }
  };

  const handleRejectApplication = async (appId) => {
    if (!window.confirm("Are you sure you want to reject this application?")) return;
    const reason = prompt("Enter rejection reason:");
    if (reason) {
      setIsRejectingId(appId);
      try {
        await rejectApplication(appId, reason);
        toast.success("Application rejected!");
        // Update local state if modal is open
        if (selectedApplication && (selectedApplication.id === appId || selectedApplication._id === appId)) {
          setSelectedApplication(prev => ({
            ...prev,
            status: 'rejected',
            rejectionReason: reason
          }));
        }
        fetchApplications();
      } catch (error) {
        toast.error("Failed to reject application");
        console.log(error)
      } finally {
        setIsRejectingId(null);
      }
    }
  };

  const handleDeleteApplication = async (appId) => {
    if (window.confirm("Are you sure you want to delete this application?")) {
      setIsDeletingId(appId);
      try {
        await deleteApplication(appId);
        // Close modal if the deleted application is open
        if (selectedApplication && (selectedApplication.id === appId || selectedApplication._id === appId)) {
          setIsViewModalOpen(false);
          setSelectedApplication(null);
        }
        fetchApplications();
      } catch (error) {
        toast.error("Failed to delete application");
        console.log(error)
      } finally {
        setIsDeletingId(null);
      }
    }
  };

  const handleViewDetails = async (appId) => {
    setIsLoadingDetails(true);
    setSelectedAppProducts([]);
    try {
      const token = JSON.parse(localStorage.getItem('accessToken'));
      const [application, prodRes] = await Promise.all([
        getApplicationById(appId),
        fetch(`${import.meta.env.VITE_BASE_URL}/products/admin-all?applicationId=${appId}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ products: [] }))
      ]);
      if (application) {
        setSelectedApplication(application);
        setSelectedAppProducts(prodRes.products || []);
        setIsViewModalOpen(true);
        setActiveDetailTab('overview');
      } else {
        toast.error("Failed to load application details");
      }
    } catch (error) {
      toast.error("Failed to load application details");
      console.log(error)
    } finally {
      setIsLoadingDetails(false);
    }
  };

  // Handle Download Certificate
  const handleDownloadCertificate = async (appId) => {
    try {
      toast.success("Certificate download initiated!" + appId);
      // Implement actual download logic here
    } catch (error) {
      toast.error("Failed to download certificate");
      console.log(error)
    }
  };

  // Handle bulk selection
  const toggleSelectAll = () => {
    if (selectedApplications.length === filteredApplications.length) {
      setSelectedApplications([]);
    } else {
      setSelectedApplications(filteredApplications.map(app => app.id || app._id));
    }
  };

  const toggleSelectApplication = (appId) => {
    setSelectedApplications(prev =>
      prev.includes(appId)
        ? prev.filter(id => id !== appId)
        : [...prev, appId]
    );
  };

  // Handle bulk delete
  const handleBulkDelete = async () => {
    if (selectedApplications.length === 0) {
      toast.warning("No applications selected");
      return;
    }

    if (window.confirm(`Are you sure you want to delete ${selectedApplications.length} selected applications?`)) {
      setIsBulkDeleting(true);
      try {
        const deletePromises = selectedApplications.map(id => deleteApplication(id));
        await Promise.all(deletePromises);
        setSelectedApplications([]);
        toast.success(`${selectedApplications.length} applications deleted successfully!`);
        fetchApplications();
      } catch (error) {
        toast.error("Failed to delete some applications");
        console.log(error);
      } finally {
        setIsBulkDeleting(false);
      }
    }
  };

  // Handle bulk issue
  const handleBulkIssue = async () => {
    if (selectedApplications.length === 0) {
      toast.warning("No applications selected");
      return;
    }

    // Filter only accepted applications
    const acceptedApplications = selectedApplications.filter(appId => {
      const app = applications.find(a => a.id === appId || a._id === appId);
      return app && (app.status === 'Submitted');
    });

    if (acceptedApplications.length === 0) {
      toast.warning("No accepted applications selected. Please accept applications first.");
      return;
    }

    if (window.confirm(`Are you sure you want to issue certificates for ${acceptedApplications.length} accepted applications?`)) {
      setIsIssuing(true);
      try {
        const results = [];
        for (const appId of acceptedApplications) {
          try {
            const result = await addCertificate(appId);
            results.push({ appId, success: result.success });
            // Small delay to prevent overwhelming the server
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (error) {
            results.push({ appId, success: false, error: error.message });
          }
        }

        const successful = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;

        if (successful > 0) {
          toast.success(`${successful} certificates issued successfully!`);
        }
        if (failed > 0) {
          toast.error(`${failed} certificates failed to issue`);
        }

        setSelectedApplications([]);
        fetchApplications();
      } catch (error) {
        toast.error("Failed to issue some certificates");
        console.error("Bulk issue error:", error);
      } finally {
        setIsIssuing(false);
      }
    }
  };

  // Handle bulk export
  const handleBulkExport = () => {
    if (selectedApplications.length === 0) {
      toast.warning("No applications selected");
      return;
    }

    toast.success(`Exporting ${selectedApplications.length} applications`);
  };

  // Calculate tab counts
  const getTabCounts = () => {
    return {
      all: applications.length,
      new: applications.filter(a => a.status === 'Submitted' || a.status === 'submitted').length,
      pending: applications.filter(a => {
        const isProcessing = !['Issued', 'Rejected', 'Expired'].includes(a.status);
        return isProcessing;
      }).length,
      initial: applications.filter(a => !a.category?.toLowerCase().includes('renewal') && !a.category?.toLowerCase().includes('ad-on') && a.type !== 'Ad-On').length,
      renewal: applications.filter(a => a.category?.toLowerCase().includes('renewal') || a.type === 'Renewal').length,
      addon: applications.filter(a => a.category?.toLowerCase().includes('ad-on') || a.type === 'Ad-On').length,
      accepted: applications.filter(a =>
        a.status === 'accepted' || a.status === 'Accepted'
      ).length,
      issued: applications.filter(a =>
        a.status === 'issued' || a.status === 'Issued'
      ).length,
      rejected: applications.filter(a =>
        a.status === 'rejected' || a.status === 'Rejected'
      ).length,
    };
  };

  const tabCounts = getTabCounts();

  const tabs = [
    { id: 'all', label: 'All Applications', count: tabCounts.all },
    { id: 'new', label: 'New Application', count: tabCounts.new },
    { id: 'initial', label: 'Initial Application', count: tabCounts.initial },
    { id: 'pending', label: 'In Progress', count: tabCounts.pending },
    { id: 'renewal', label: 'Renewal', count: tabCounts.renewal },
    { id: 'addon', label: 'Ad-On Application', count: tabCounts.addon },
    { id: 'accepted', label: 'Accepted', count: tabCounts.accepted },
    { id: 'issued', label: 'Issued', count: tabCounts.issued },
    { id: 'rejected', label: 'Rejected', count: tabCounts.rejected },
  ];

  // Get status badge configuration
  const getStatusConfig = (status) => {
    const statusLower = status?.toLowerCase();
    switch (statusLower) {
      case 'pending':
      case 'submitted':
        return { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock };
      case 'accepted':
        return { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle };
      case 'issued':
        return { bg: 'bg-green-100', text: 'text-green-800', icon: FileCheck };
      case 'rejected':
        return { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle };
      case 'under_review':
      case 'review':
        return { bg: 'bg-purple-100', text: 'text-purple-800', icon: Clock };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-800', icon: FileText };
    }
  };

  // Get type badge configuration
  const getTypeConfig = (type) => {
    const typeLower = type?.toLowerCase();
    if (typeLower === 'ad-on' || typeLower?.includes('ad-on')) {
      return { bg: 'bg-purple-100', text: 'text-purple-800' };
    } else if (typeLower === 'renewal' || typeLower?.includes('renewal')) {
      return { bg: 'bg-indigo-100', text: 'text-indigo-800' };
    }
    return { bg: 'bg-blue-100', text: 'text-blue-800' };
  };

  // Get yes/no badge
  const getYesNoBadge = (value) => {
    return value === 'yes'
      ? <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">Yes</span>
      : <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">No</span>;
  };

  // Close modal
  const closeModal = () => {
    setIsViewModalOpen(false);
    setSelectedApplication(null);
    setSelectedAppProducts([]);
  };

  // View Modal Component
  const ViewApplicationModal = () => {
    if (!selectedApplication) return null;

    const baseUrl = import.meta.env.VITE_BASE_URL || 'http://localhost:5000/api';
    const getDocumentUrl = (path) => {
      if (!path) return '#';
      if (Array.isArray(path)) {
        if (path.length === 0) return '#';
        path = path[0];
      }
      if (typeof path !== 'string') return '#';
      if (path.startsWith('http')) return path;

      // Clean baseUrl by removing trailing slash if present
      const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

      // If path starts with /api/, strip the /api/ prefix so we don't duplicate it
      let relativePath = path;
      if (relativePath.startsWith('/api/')) {
        relativePath = relativePath.slice(4); // Keep leading slash, i.e., /files/...
      }

      // Ensure the relative path has a leading slash
      if (!relativePath.startsWith('/')) {
        relativePath = '/' + relativePath;
      }

      // If the path doesn't start with /files/ or /api/files/, prefix it with /files/
      if (!relativePath.startsWith('/files/')) {
        relativePath = '/files' + relativePath;
      }

      return `${cleanBase}${relativePath}`;
    };

    const statusConfig = getStatusConfig(selectedApplication.status);
    const StatusIcon = statusConfig.icon;
    const typeConfig = getTypeConfig(selectedApplication.applicationType);
    const appId = selectedApplication.id || selectedApplication._id;

    const [isAcknowledging, setIsAcknowledging] = useState(false);
    const [selectedProductIds, setSelectedProductIds] = useState([]);
    const [productCategoriesMap, setProductCategoriesMap] = useState({});

    const handleAcknowledgeSelectedProducts = async () => {
      if (selectedProductIds.length === 0) {
        toast.info("Please select at least one product to acknowledge.");
        return;
      }

      // Ensure every selected product has a category chosen
      const unassigned = selectedProductIds.filter(id => {
        const prod = selectedAppProducts.find(p => (p._id || p.id) === id);
        return !(productCategoriesMap[id] || prod?.category);
      });

      if (unassigned.length > 0) {
        toast.error("Please pick a category for each selected product before acknowledging.");
        return;
      }

      setIsAcknowledging(true);
      try {
        const approvePromises = selectedProductIds.map(id => {
          const prod = selectedAppProducts.find(p => (p._id || p.id) === id);
          const cat = productCategoriesMap[id] || prod?.category || '';
          return approveProduct(id, cat);
        });
        await Promise.all(approvePromises);
        toast.success(`${selectedProductIds.length} product(s) acknowledged successfully!`);
        // Update local state to show them as acknowledged
        setSelectedAppProducts(prev => prev.map(p => {
          const pid = p._id || p.id;
          if (selectedProductIds.includes(pid)) {
            const cat = productCategoriesMap[pid] || p.category || '';
            return { ...p, status: 'acknowledged', category: cat };
          }
          return p;
        }));
        setSelectedProductIds([]); // Clear selection
      } catch (err) {
        toast.error("Failed to acknowledge some products");
        console.error(err);
      } finally {
        setIsAcknowledging(false);
      }
    };

    const detailTabs = [
      { id: 'overview', label: 'Overview', icon: Info },
      { id: 'documents', label: 'Documents', icon: File },
      { id: 'halal-history', label: 'Halal History', icon: Award },
      { id: 'product-composition', label: 'Product Composition', icon: Package },
      { id: 'facilities', label: 'Facilities', icon: Factory },
      { id: 'markets', label: 'Markets', icon: Globe2 },
      { id: 'audit-report', label: 'Audit Report', icon: FileText },
      { id: 'products', label: `Products${selectedAppProducts.length > 0 ? ` (${selectedAppProducts.length})` : ''}`, icon: Package },
    ];

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
          {/* Modal Header */}
          <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <FileText className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Application #{selectedApplication.applicationNumber || appId.slice(-8)}
                </h2>
                <p className="text-sm text-gray-600">
                  Submitted on {formatDateTime(selectedApplication.createdAt || selectedApplication.submissionDate)}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusConfig.bg} ${statusConfig.text}`}>
                <StatusIcon className="w-4 h-4 mr-1" />
                {selectedApplication.status?.charAt(0).toUpperCase() + selectedApplication.status?.slice(1) || 'Unknown'}
              </span>
              {selectedApplication.editRequest?.status === 'pending' && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                  Edit Pending
                </span>
              )}
              {selectedApplication.editRequest?.status === 'approved' && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                  Edit Approved
                </span>
              )}
              <button
                onClick={closeModal}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
              >
                <XCircle className="w-5 h-5 text-gray-500" />
              </button>
            </div>
          </div>

          {/* Detail Tabs */}
          <div className="border-b border-gray-200 px-6">
            <div className="flex space-x-4">
              {detailTabs.map((tab) => {
                const TabIcon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDetailTab(tab.id)}
                    className={`py-3 px-2 border-b-2 font-medium text-sm flex items-center space-x-2 transition-colors duration-200 ${activeDetailTab === tab.id
                      ? 'border-[#00853b] text-[#00853b]'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                      }`}
                  >
                    <TabIcon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modal Content */}
          <div className="overflow-y-auto max-h-[calc(90vh-180px)]">
            <div className="p-6">
              {selectedApplication.editRequest?.status && selectedApplication.editRequest.status !== 'none' && selectedApplication.editRequest.status !== 'completed' && (
                <div className={`mb-5 rounded-lg p-4 border ${
                  selectedApplication.editRequest.status === 'approved'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : selectedApplication.editRequest.status === 'rejected'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-sm">
                      <p className="font-semibold">
                        {selectedApplication.editRequest.status === 'approved'
                          ? 'Client approved your edit request'
                          : selectedApplication.editRequest.status === 'rejected'
                          ? 'Client rejected the previous edit request'
                          : 'Edit request pending client approval'}
                      </p>
                      {selectedApplication.editRequest.details && (
                        <p className="text-xs mt-1 whitespace-pre-wrap">
                          <strong>Requested details:</strong> {selectedApplication.editRequest.details}
                        </p>
                      )}
                      {selectedApplication.editRequest.status === 'rejected' && selectedApplication.editRequest.rejectionReason && (
                        <p className="text-xs mt-1">
                          <strong>Client reason:</strong> {selectedApplication.editRequest.rejectionReason}
                        </p>
                      )}
                    </div>
                    {selectedApplication.editRequest.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => openAdminEditModal(selectedApplication)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00853b] text-white hover:bg-green-700 text-xs font-semibold shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Application
                      </button>
                    )}
                  </div>
                </div>
              )}
              {/* Overview Tab */}
              {activeDetailTab === 'overview' && (
                <div className="space-y-6">
                  {/* Company Information */}
                  <div className="bg-gray-50 rounded-lg p-5">
                    <div className="flex items-center mb-4">
                      <Building className="w-5 h-5 text-gray-500 mr-2" />
                      <h3 className="text-lg font-semibold text-gray-900">Company Information</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Company Name</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.company?.companyName || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Company Registration No.</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.company?.registrationNo || 'N/A'}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm text-gray-600">Address</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.company?.address || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Primary Contact */}
                  <div className="bg-gray-50 rounded-lg p-5">
                    <div className="flex items-center mb-4">
                      <User className="w-5 h-5 text-gray-500 mr-2" />
                      <h3 className="text-lg font-semibold text-gray-900">Primary Contact</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Name</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.primaryContact?.name || selectedApplication.authorizedBy?.name || selectedApplication.applicantName || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Position/Title</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.primaryContact?.positionTitle || selectedApplication.authorizedBy?.positionTitle || selectedApplication.positionTitle || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Email</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.primaryContact?.email || selectedApplication.company?.email || selectedApplication.applicantEmail || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Phone</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.primaryContact?.telephoneNo || selectedApplication.company?.phone || selectedApplication.applicantPhone || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Food Safety Programs */}
                  {selectedApplication.foodSafetyPrograms && selectedApplication.foodSafetyPrograms.length > 0 && (
                    <div className="bg-gray-50 rounded-lg p-5">
                      <div className="flex items-center mb-4">
                        <CheckSquare className="w-5 h-5 text-gray-500 mr-2" />
                        <h3 className="text-lg font-semibold text-gray-900">Food Safety Programs</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedApplication.foodSafetyPrograms.map((program, index) => (
                          <span key={index} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                            {program}
                          </span>
                        ))}
                        {selectedApplication.foodSafetyPrograms.includes('Other') && selectedApplication.otherFoodSafetyProgram && (
                          <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm">
                            Other: {selectedApplication.otherFoodSafetyProgram}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Prepared By */}
                  {selectedApplication.authorizedBy && (
                    <div className="bg-gray-50 rounded-lg p-5">
                      <div className="flex items-center mb-4">
                        <User className="w-5 h-5 text-gray-500 mr-2" />
                        <h3 className="text-lg font-semibold text-gray-900">Prepared By</h3>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <p className="text-sm text-gray-600">Name</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.authorizedBy.name || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Position/Title</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.authorizedBy.positionTitle || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Date Authorized</p>
                          <p className="font-medium text-gray-900">
                            {formatDate(selectedApplication.authorizedBy.dateAuthorized)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Application Details */}
                  <div className="bg-gray-50 rounded-lg p-5">
                    <div className="flex items-center mb-4">
                      <Info className="w-5 h-5 text-gray-500 mr-2" />
                      <h3 className="text-lg font-semibold text-gray-900">Application Details</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Application ID</p>
                        <p className="font-medium text-gray-900">{appId || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Application Type</p>
                        <span className={`inline-flex px-3 py-1 text-xs font-medium rounded-full ${typeConfig.bg} ${typeConfig.text}`}>
                          {selectedApplication.applicationType?.charAt(0).toUpperCase() + selectedApplication.applicationType?.slice(1) || 'New'}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Submission Date</p>
                        <p className="font-medium text-gray-900">
                          {formatDateTime(selectedApplication.createdAt || selectedApplication.submissionDate)}
                        </p>
                      </div>
                      {selectedApplication.updatedAt && (
                        <div>
                          <p className="text-sm text-gray-600">Last Updated</p>
                          <p className="font-medium text-gray-900">
                            {formatDateTime(selectedApplication.updatedAt)}
                          </p>
                        </div>
                      )}
                      {selectedApplication.rejectionReason && (
                        <div className="col-span-2">
                          <p className="text-sm text-red-600">Rejection Reason</p>
                          <p className="font-medium text-red-700">
                            {selectedApplication.rejectionReason}
                          </p>
                        </div>
                      )}
                      {selectedApplication.certificateId && (
                        <div>
                          <p className="text-sm text-green-600">Certificate ID</p>
                          <p className="font-medium text-green-700">
                            {selectedApplication.certificateId}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Documents Tab */}
              {activeDetailTab === 'documents' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Supporting Documents</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        { label: 'MANCAP Certificate', field: 'mancapDocument', compulsory: false },
                        { label: 'NAFDAC Certificate', field: 'nafdacDocument', compulsory: false },
                        { label: 'CAC Document', field: 'cacDocument', compulsory: true },
                        { label: 'Company Profile', field: 'companyProfileDocument', compulsory: true },
                        { label: 'Raw Materials List', field: 'rawMaterialsDocument', compulsory: false },
                      ].map((doc, index) => (
                        <div key={index} className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg">
                          <div>
                            <div className="flex items-center gap-2">
                              <FileText className="w-5 h-5 text-gray-400" />
                              <span className="font-medium text-gray-900">{doc.label}</span>
                              {doc.compulsory && <span className="text-xs text-red-500 font-medium">*</span>}
                            </div>
                            <span className="text-xs text-gray-500 mt-1 block">
                              {selectedApplication[doc.field] ? 'Document provided' : 'Not provided'}
                            </span>
                          </div>
                          {selectedApplication[doc.field] && (
                            <a
                              href={getDocumentUrl(selectedApplication[doc.field])}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-md text-sm font-medium transition-colors"
                            >
                              View
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Halal History Tab */}
              {activeDetailTab === 'halal-history' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Halal Certification History</h3>

                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-gray-600 mb-2">
                          Has the company ever applied for Halal certification previously?
                        </p>
                        {getYesNoBadge(selectedApplication.hasAppliedBefore)}
                        {selectedApplication.hasAppliedBefore === 'yes' && selectedApplication.previousHalalAgency && (
                          <div className="mt-2">
                            <p className="text-sm text-gray-600">Previous Halal Agency:</p>
                            <p className="font-medium text-gray-900">{selectedApplication.previousHalalAgency}</p>
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-sm text-gray-600 mb-2">
                          Has the factory ever been supervised before?
                        </p>
                        {getYesNoBadge(selectedApplication.hasBeenSupervisedBefore)}
                        {selectedApplication.hasBeenSupervisedBefore === 'yes' && selectedApplication.supervisingHalalAgency && (
                          <div className="mt-2">
                            <p className="text-sm text-gray-600">Supervising Halal Agency:</p>
                            <p className="font-medium text-gray-900">{selectedApplication.supervisingHalalAgency}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Product Composition Tab */}
              {activeDetailTab === 'product-composition' && (
                <div className="space-y-6">
                  {/* Product Information */}
                  <div className="bg-gray-50 rounded-lg p-5">
                    <div className="flex items-center mb-4">
                      <Package className="w-5 h-5 text-gray-500 mr-2" />
                      <h3 className="text-lg font-semibold text-gray-900">Product Information</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Category</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.category || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Market Type</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.marketType || 'N/A'}
                          {selectedApplication.marketType === 'Other' && selectedApplication.marketTypeOther &&
                            ` - ${selectedApplication.marketTypeOther}`}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Brand Type</p>
                        <p className="font-medium text-gray-900">
                          {selectedApplication.brandType || 'N/A'}
                          {selectedApplication.brandType === 'Other' && selectedApplication.brandTypeOther &&
                            ` - ${selectedApplication.brandTypeOther}`}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Product Composition</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Uses pork or pork derivatives?</p>
                        {getYesNoBadge(selectedApplication.usesPorkOrDerivatives)}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Uses animal meat or derivatives?</p>
                        {getYesNoBadge(selectedApplication.usesAnimalMeatOrDerivatives)}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Uses gelatin or capsule?</p>
                        {getYesNoBadge(selectedApplication.usesGelatinOrCapsule)}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Contains alcohol?</p>
                        {getYesNoBadge(selectedApplication.containsAlcohol)}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Additives/flavour contain alcohol?</p>
                        {getYesNoBadge(selectedApplication.additivesOrFlavourContainAlcohol)}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Uses glycerine or derivatives?</p>
                        {getYesNoBadge(selectedApplication.usesGlycerineOrDerivatives)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Products Tab */}
              {activeDetailTab === 'products' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">
                        Products Under This Application
                        {selectedAppProducts.length > 0 && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                            {selectedAppProducts.length}
                          </span>
                        )}
                      </h3>
                      {selectedAppProducts.some(p => p.status === 'requested' || p.status === 'Requested' || p.status === 'pending' || p.status === 'Pending') && hasPrivilege('Application Officer') && (
                        <div className="flex items-center space-x-2">
                          {selectedProductIds.length > 0 && (
                            <div className="flex items-center space-x-2 mr-2">
                              <span className="text-xs text-gray-500 font-medium hidden sm:inline">Set Category:</span>
                              <select
                                className="text-xs rounded-md border border-gray-300 py-1.5 px-2 bg-white"
                                onChange={(e) => {
                                  const cat = e.target.value;
                                  if (!cat) return;
                                  const updated = { ...productCategoriesMap };
                                  selectedProductIds.forEach(id => {
                                    updated[id] = cat;
                                  });
                                  setProductCategoriesMap(updated);
                                }}
                                defaultValue=""
                              >
                                <option value="" disabled>-- Apply category to selected --</option>
                                {PRODUCT_CATEGORIES.map(cat => (
                                  <option key={cat} value={cat}>{cat}</option>
                                ))}
                              </select>
                            </div>
                          )}
                          <button
                            onClick={handleAcknowledgeSelectedProducts}
                            disabled={isAcknowledging || selectedProductIds.length === 0}
                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${selectedProductIds.length > 0
                              ? 'bg-green-600 text-white hover:bg-green-700'
                              : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                              }`}
                          >
                            {isAcknowledging ? 'Acknowledging...' : `Acknowledge Selected (${selectedProductIds.length})`}
                          </button>
                        </div>
                      )}
                    </div>
                    {selectedAppProducts.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="px-4 py-3 text-left font-semibold text-gray-600 w-10">
                                <input
                                  type="checkbox"
                                  className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                                  checked={
                                    selectedAppProducts.filter(p => p.status === 'requested' || p.status === 'Requested' || p.status === 'pending' || p.status === 'Pending').length > 0 &&
                                    selectedProductIds.length === selectedAppProducts.filter(p => p.status === 'requested' || p.status === 'Requested' || p.status === 'pending' || p.status === 'Pending').length
                                  }
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const pendingIds = selectedAppProducts
                                        .filter(p => p.status === 'requested' || p.status === 'Requested' || p.status === 'pending' || p.status === 'Pending')
                                        .map(p => p._id || p.id);
                                      setSelectedProductIds(pendingIds);
                                    } else {
                                      setSelectedProductIds([]);
                                    }
                                  }}
                                />
                              </th>
                              <th className="px-4 py-3 text-left font-semibold text-gray-600">Product Name</th>
                              <th className="px-4 py-3 text-left font-semibold text-gray-600">Category</th>
                              <th className="px-4 py-3 text-left font-semibold text-gray-600">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {selectedAppProducts.map((product, i) => {
                              const isPending = product.status === 'requested' || product.status === 'Requested' || product.status === 'pending' || product.status === 'Pending';
                              return (
                                <tr key={product._id || i} className="hover:bg-white">
                                  <td className="px-4 py-3">
                                    {isPending ? (
                                      <input
                                        type="checkbox"
                                        className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                                        checked={selectedProductIds.includes(product._id || product.id)}
                                        onChange={(e) => {
                                          if (e.target.checked) {
                                            setSelectedProductIds(prev => [...prev, product._id || product.id]);
                                          } else {
                                            setSelectedProductIds(prev => prev.filter(id => id !== (product._id || product.id)));
                                          }
                                        }}
                                      />
                                    ) : (
                                      <input type="checkbox" disabled className="w-4 h-4 rounded border-gray-300 text-gray-300 cursor-not-allowed opacity-50" />
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-medium text-gray-900">{product.name}</td>
                                  <td className="px-4 py-3 text-gray-500">
                                    {isPending ? (
                                      <select
                                        className="text-xs rounded-lg border border-gray-300 py-1.5 px-2.5 focus:ring-1 focus:ring-green-500 focus:border-green-500 bg-white"
                                        value={productCategoriesMap[product._id || product.id] || product.category || ''}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setProductCategoriesMap(prev => ({
                                            ...prev,
                                            [product._id || product.id]: val
                                          }));
                                        }}
                                      >
                                        <option value="">-- Select Category --</option>
                                        {PRODUCT_CATEGORIES.map(cat => (
                                          <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                      </select>
                                    ) : (
                                      product.category ? (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                          {product.category}
                                        </span>
                                      ) : (
                                        <span className="text-gray-400 italic text-xs">Uncategorized</span>
                                      )
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${product.status === 'acknowledged' ? 'bg-green-100 text-green-700' :
                                      product.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                        'bg-yellow-100 text-yellow-700'
                                      }`}>
                                      {product.status || 'Pending'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (selectedApplication.productList && selectedApplication.productList.length > 0) ? (
                      <div className="space-y-3">
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                          Products listed in application submission (no linked product records found in catalog):
                        </p>
                        <ul className="divide-y divide-gray-200 bg-white rounded-lg border border-gray-200">
                          {selectedApplication.productList.map((prodName, idx) => (
                            <li key={idx} className="px-4 py-2.5 text-sm font-medium text-gray-800 flex items-center justify-between">
                              <span>{prodName}</span>
                              <span className="text-xs text-gray-400">Submitted with application</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm italic">No products have been submitted for this application yet.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Facilities Tab */}
              {activeDetailTab === 'facilities' && (
                <div className="space-y-6">
                  {/* Manufacturing Facility */}
                  {(() => {
                    const rawMfg = selectedApplication.manufacturingFacility || {};
                    const branch = typeof selectedApplication.branchId === 'object' ? selectedApplication.branchId : null;
                    const mfg = {
                      companyName: rawMfg.companyName || branch?.branchName || '',
                      address: rawMfg.address || branch?.address || '',
                      localGovtArea: rawMfg.localGovtArea || branch?.lga || '',
                      city: rawMfg.city || branch?.city || '',
                      state: rawMfg.state || branch?.state || '',
                      country: rawMfg.country || branch?.country || '',
                      plantContact: rawMfg.plantContact || branch?.contactName || '',
                      positionTitle: rawMfg.positionTitle || branch?.positionTitle || '',
                      telephoneNo: rawMfg.telephoneNo || branch?.contactNumber || '',
                      emailAddress: rawMfg.emailAddress || selectedApplication.company?.email || '',
                      governmentPlantCode: rawMfg.governmentPlantCode || branch?.governmentPlantCode || ''
                    };
                    const hasMfg = Object.values(mfg).some(v => typeof v === 'string' ? v.trim() !== '' : Boolean(v));
                    return (
                    <div className="bg-gray-50 rounded-lg p-5">
                      <div className="flex items-center mb-4">
                        <Factory className="w-5 h-5 text-gray-500 mr-2" />
                        <h3 className="text-lg font-semibold text-gray-900">Manufacturing Facility</h3>
                      </div>

                      {hasMfg ? (
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-gray-600">Company/Plant Name</p>
                            <p className="font-medium text-gray-900">
                              {mfg.companyName || 'N/A'}
                            </p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-sm text-gray-600">Address</p>
                            <p className="font-medium text-gray-900">
                              {mfg.address || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Local Govt. Area</p>
                            <p className="font-medium text-gray-900">
                              {mfg.localGovtArea || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">City</p>
                            <p className="font-medium text-gray-900">
                              {mfg.city || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">State</p>
                            <p className="font-medium text-gray-900">
                              {mfg.state || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Country</p>
                            <p className="font-medium text-gray-900">
                              {mfg.country || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Plant Contact</p>
                            <p className="font-medium text-gray-900">
                              {mfg.plantContact || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Position/Title</p>
                            <p className="font-medium text-gray-900">
                              {mfg.positionTitle || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Telephone No.</p>
                            <p className="font-medium text-gray-900">
                              {mfg.telephoneNo || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Email Address</p>
                            <p className="font-medium text-gray-900">
                              {mfg.emailAddress || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Government Plant Code</p>
                            <p className="font-medium text-gray-900">
                              {mfg.governmentPlantCode || 'N/A'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-gray-500 italic">Same as company address</p>
                      )}
                    </div>
                    );
                  })()}

                  {/* Additional Facilities */}
                  {selectedApplication.additionalFacilities && selectedApplication.additionalFacilities.length > 0 && (
                    <div className="bg-gray-50 rounded-lg p-5">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Additional Manufacturing Locations</h3>

                      {selectedApplication.additionalFacilities.map((facility, index) => (
                        <div key={index} className="mb-6 last:mb-0 border-b border-gray-200 pb-6 last:border-0 last:pb-0">
                          <h4 className="font-medium text-gray-900 mb-3">Facility #{index + 1}</h4>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm text-gray-600">Company/Plant Name</p>
                              <p className="font-medium text-gray-900">{facility?.companyName || 'N/A'}</p>
                            </div>
                            <div className="col-span-2">
                              <p className="text-sm text-gray-600">Address</p>
                              <p className="font-medium text-gray-900">{facility.address || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Local Govt. Area</p>
                              <p className="font-medium text-gray-900">{facility.localGovtArea || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">City</p>
                              <p className="font-medium text-gray-900">{facility.city || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">State</p>
                              <p className="font-medium text-gray-900">{facility.state || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Country</p>
                              <p className="font-medium text-gray-900">{facility.country || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Plant Contact</p>
                              <p className="font-medium text-gray-900">{facility.plantContact || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Position/Title</p>
                              <p className="font-medium text-gray-900">{facility.positionTitle || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Telephone No.</p>
                              <p className="font-medium text-gray-900">{facility.telephoneNo || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Email Address</p>
                              <p className="font-medium text-gray-900">{facility.emailAddress || 'N/A'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Packaging Plant */}
                  {selectedApplication.packagingPlant && selectedApplication.packagingPlant.exists && (
                    <div className="bg-gray-50 rounded-lg p-5">
                      <div className="flex items-center mb-4">
                        <Package className="w-5 h-5 text-gray-500 mr-2" />
                        <h3 className="text-lg font-semibold text-gray-900">Packaging Plant</h3>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-gray-600">Company/Plant Name</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant?.companyName || 'N/A'}
                          </p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-sm text-gray-600">Address</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.address || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Local Govt. Area</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.localGovtArea || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">City</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.city || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">State</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.state || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Country</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.country || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Plant Contact</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.plantContact || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Position/Title</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.positionTitle || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Telephone No.</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.telephoneNo || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Email Address</p>
                          <p className="font-medium text-gray-900">
                            {selectedApplication.packagingPlant.emailAddress || 'N/A'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Markets Tab */}
              {activeDetailTab === 'markets' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Geographic Markets</h3>

                    {selectedApplication.geographicMarkets && selectedApplication.geographicMarkets.length > 0 ? (
                      <div>
                        <div className="flex flex-wrap gap-2 mb-4">
                          {selectedApplication.geographicMarkets.map((market, index) => (
                            <span key={index} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                              {market}
                            </span>
                          ))}
                        </div>
                        {selectedApplication.geographicMarkets.includes('Other') && selectedApplication.geographicMarketsOther && (
                          <div>
                            <p className="text-sm text-gray-600">Other market specified:</p>
                            <p className="font-medium text-gray-900">{selectedApplication.geographicMarketsOther}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-gray-500 italic">No geographic markets specified</p>
                    )}
                  </div>
                </div>
              )}

              {/* Audit Report Tab */}
              {activeDetailTab === 'audit-report' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Audit Reports</h3>
                    {selectedApplication.processData?.audit?.auditReportFile ? (
                      <div className="flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-lg">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">Final Audit Report</h4>
                          <p className="text-sm text-gray-500">Document uploaded by the lead auditor after completion.</p>
                        </div>
                        <a
                          href={getDocumentUrl(selectedApplication.processData.audit.auditReportFile)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium rounded-lg text-sm transition-colors"
                        >
                          View Report
                        </a>
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm">No audit report has been attached to this application yet.</p>
                    )}
                  </div>
                </div>
              )}


              {/* Additional Notes */}
              {selectedApplication.description && (
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Additional Notes</h3>
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-gray-800">{selectedApplication.description}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="border-t border-gray-200 px-6 py-3 bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg font-medium transition-colors duration-200"
                >
                  Close
                </button>
              </div>
              <div className="flex items-center space-x-3">
                {selectedApplication.editRequest?.status === 'approved' ? (
                  <button
                    type="button"
                    onClick={() => openAdminEditModal(selectedApplication)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#00853b] text-white hover:bg-green-700 rounded-lg text-sm font-semibold transition-colors"
                  >
                    <Edit3 className="w-4 h-4" /> Edit Application
                  </button>
                ) : selectedApplication.editRequest?.status === 'pending' ? (
                  <button
                    type="button"
                    onClick={() => setEditRequestModalApp(selectedApplication)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 hover:bg-amber-200 rounded-lg text-sm font-semibold transition-colors"
                  >
                    <Clock className="w-4 h-4" /> Edit Request Pending
                  </button>
                ) : selectedApplication.status !== 'Rejected' ? (
                  <button
                    type="button"
                    onClick={() => setEditRequestModalApp(selectedApplication)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white hover:bg-amber-700 rounded-lg text-sm font-semibold transition-colors"
                  >
                    <Edit3 className="w-4 h-4" /> Request Edit
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 lg:p-8 pt-20 lg:pt-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Applications</h1>
            <p className="text-gray-600 mt-1">Manage and review certification applications</p>
          </div>
          <div className="flex items-center gap-3">
            {errors && (
              <div className="flex items-center gap-1 text-red-600 text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{errors}</span>
              </div>
            )}
            <button
              onClick={handleRefresh}
              disabled={isLoading || isRefreshing}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#00853b] text-white rounded-lg hover:bg-green-700 font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading || isRefreshing ? 'animate-spin' : ''}`} />
              {isLoading || isRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              disabled={isLoading}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 flex items-center ${activeTab === tab.id
                ? 'bg-[#00853b] text-white shadow-sm'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {tab.label}
              <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${activeTab === tab.id ? 'bg-white/20' : 'bg-gray-100'
                }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 lg:p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Filters</h3>
          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
          >
            <Filter className="w-5 h-5" />
          </button>
        </div>

        <div className={`${isFilterOpen ? 'block' : 'hidden lg:block'}`}>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="relative" ref={companySearchRef}>
              <label className="block text-sm font-medium text-gray-700 mb-2">Company</label>
              <div className="relative">
                <Building className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by company name or reg no..."
                  className="pl-10 pr-9 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] transition-colors"
                  value={filter.company}
                  onChange={(e) => {
                    setFilter({ ...filter, company: e.target.value });
                    setShowSuggestions(true);
                  }}
                  onFocus={() => {
                    if (filter.company || companySuggestions.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setShowSuggestions(false);
                    }
                  }}
                  disabled={isLoading}
                  autoComplete="off"
                />
                {filter.company && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilter({ ...filter, company: '' });
                      setCompanySuggestions([]);
                      setShowSuggestions(false);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5 rounded cursor-pointer transition-colors"
                    title="Clear company search"
                    tabIndex={-1}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                {showSuggestions && filter.company.trim().length > 0 && (
                  <div className="absolute z-30 w-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-gray-100 animate-in fade-in duration-150">
                    {companySuggestions.length > 0 ? (
                      companySuggestions.map((company) => (
                        <button
                          key={company._id || company.companyName}
                          type="button"
                          className="w-full cursor-pointer text-left px-3.5 py-2.5 hover:bg-emerald-50/70 transition-colors flex items-center justify-between group"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleCompanySuggestionClick(company.companyName);
                          }}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0 w-full">
                            <div className="w-7 h-7 rounded-lg bg-gray-100 group-hover:bg-[#00853b]/10 flex items-center justify-center shrink-0 transition-colors">
                              <Building className="w-3.5 h-3.5 text-gray-500 group-hover:text-[#00853b] transition-colors" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-gray-900 text-sm group-hover:text-[#00853b] transition-colors truncate">
                                {company.companyName}
                              </div>
                              {company.email && (
                                <div className="text-xs text-gray-500 truncate">{company.email}</div>
                              )}
                            </div>
                          </div>
                        </button>
                      ))
                    ) : filter.company.trim().length >= 2 ? (
                      <div className="px-4 py-3 text-xs text-gray-500 text-center">
                        No companies found matching &ldquo;{filter.company}&rdquo;
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <div className="relative">
                <select
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b] appearance-none"
                  value={filter.status}
                  onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                  disabled={isLoading}
                >
                  <option value="">All Status</option>
                  {[
                    "Submitted", "Issued", "Renewal", "Rejected", "Accepted",
                    "With Shari'a Board", "Successful", "Audit Session", "NC Closed",
                    "Audit Report Submitted", "Audited", "Product Forms Received",
                    "Invoice Sent", "Payment Received", "Shari'a Board Review",
                    "Application Successful"
                  ].map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date From</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                <input
                  type="date"
                  className="pl-10 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b]"
                  value={filter.dateFrom}
                  onChange={(e) => setFilter({ ...filter, dateFrom: e.target.value })}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date To</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                <input
                  type="date"
                  className="pl-10 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-[#00853b] focus:ring-1 focus:ring-[#00853b]"
                  value={filter.dateTo}
                  onChange={(e) => setFilter({ ...filter, dateTo: e.target.value })}
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center mt-4">
            <div className="text-sm text-gray-600">
              {selectedApplications.length > 0 && (
                <span>{applications.length} Applications</span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setFilter({ company: '', dateFrom: '', dateTo: '', status: '' })}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                disabled={isLoading}
              >
                Clear All Filters
              </button>
              <button
                className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                onClick={() => alert('Export feature coming soon')}
                disabled={isLoading}
              >
                Export
              </button>
              {/* Builder-only renewal window toggle */}
              {user?.isBuilder && (
                <button
                  id="builder-renewal-toggle"
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-all duration-200 shadow-sm ${
                    showRenewals
                      ? 'bg-[#00853b] text-white border-[#006e31] hover:bg-[#006e31]'
                      : 'bg-white text-[#00853b] border-[#00853b] hover:bg-green-50'
                  }`}
                  onClick={handleToggleRenewals}
                  title={showRenewals ? 'Currently showing 6-month window — click to revert to 3 months' : 'Click to expand renewal window to 6 months'}
                >
                  <RefreshCw className={`w-4 h-4 ${showRenewals ? 'animate-spin-slow' : ''}`} />
                  {showRenewals ? '6-Month Window Active' : 'Enable 6-Month Renewals'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-8 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-16 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Applications Table */}
      {!isLoading && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] lg:min-w-0">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Company</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Manufacturing Facility</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Application ID</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedApplications.length > 0 ? (
                  paginatedApplications.map((app) => {
                    const appId = app.id || app._id;
                    const statusConfig = getStatusConfig(app.status);
                    const StatusIcon = statusConfig.icon;
                    // Keep typeConfig just in case, but we will render category
                    const typeConfig = getTypeConfig(app.applicationType);

                    return (
                      <tr key={appId} className="hover:bg-gray-50">
                        <td className="p-4">
                          <div>
                            <div className="font-medium text-gray-900">{app.company?.companyName}</div>
                            {/* <div className="text-sm text-gray-600">
                              
                            </div> */}
                            {app.company?.email && (
                              <div className="text-xs text-gray-500">{app.company?.email}</div>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-sm font-medium text-gray-900">
                            {app.branchId?.branchName || 'N/A'}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-sm font-medium text-gray-900">
                            #{app.applicationNumber || 'N/A'}
                          </div>

                        </td>
                        <td className="p-4">
                          <span className="inline-flex px-3 py-1 text-xs font-medium rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {app.category || 'N/A'}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex items-center px-3 py-1 text-xs font-medium rounded-full ${statusConfig.bg} ${statusConfig.text}`}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {app.status?.charAt(0).toUpperCase() + app.status?.slice(1) || 'Unknown'}
                          </span>
                          {app.editRequest?.status === 'pending' && (
                            <span className="mt-1 inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800">
                              Edit Pending
                            </span>
                          )}
                          {app.editRequest?.status === 'approved' && (
                            <span className="mt-1 inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-full bg-green-100 text-green-800">
                              Edit Approved
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-sm text-gray-500">
                          {formatDate(app.createdAt || app.submissionDate || app.date)}
                        </td>
                        <td className="p-4">
                          <TableActions
                            actions={[
                              {
                                label: 'Processing',
                                icon: Activity,
                                onClick: () => navigate(`/applications/${appId}/process`)
                              },
                              {
                                label: 'View Details',
                                icon: Eye,
                                onClick: () => handleViewDetails(appId)
                              },
                              app.editRequest?.status === 'approved'
                                ? {
                                    label: 'Edit Application',
                                    icon: Edit3,
                                    onClick: () => openAdminEditModal(app)
                                  }
                                : app.editRequest?.status === 'pending'
                                ? {
                                    label: 'Edit Request Pending',
                                    icon: Clock,
                                    onClick: () => setEditRequestModalApp(app)
                                  }
                                : app.status !== 'Rejected'
                                ? {
                                    label: 'Request Edit',
                                    icon: Edit3,
                                    onClick: () => setEditRequestModalApp(app)
                                  }
                                : null
                            ].filter(Boolean)}
                          />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-gray-500">
                      <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No applications found</h3>
                      <p className="text-gray-600 mb-4">Try adjusting your search or filter criteria</p>
                      <button
                        onClick={() => {
                          setFilter({ company: '', dateFrom: '', dateTo: '', status: '' });
                          setActiveTab('all');
                        }}
                        className="px-4 py-2 text-sm font-medium text-[#00853b] hover:text-green-700"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          {filteredApplications.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-gray-600">
                  Showing <span className="font-medium">{Math.min(filteredApplications.length, (currentPage - 1) * itemsPerPage + 1)}-{Math.min(filteredApplications.length, currentPage * itemsPerPage)}</span> of{' '}
                  <span className="font-medium">{filteredApplications.length}</span> applications
                </div>
                <div className="flex items-center space-x-2">
                  {totalPages > 1 && (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 bg-white border border-gray-300 shadow-sm rounded-lg transition-colors duration-200 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <span className="text-sm text-gray-600 px-2">Page {currentPage} of {totalPages}</span>
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 bg-white border border-gray-300 shadow-sm rounded-lg transition-colors duration-200 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View Application Modal */}
      {isViewModalOpen && <ViewApplicationModal />}

      <RequestEditModal
        isOpen={Boolean(editRequestModalApp)}
        application={editRequestModalApp}
        onClose={() => setEditRequestModalApp(null)}
        onSuccess={(updatedApp) => {
          fetchApplications();
          if (selectedApplication && (selectedApplication._id === updatedApp?._id || selectedApplication.id === updatedApp?._id)) {
            setSelectedApplication(updatedApp);
          }
        }}
      />

      <AdminEditApplicationModal
        isOpen={Boolean(adminEditModalApp)}
        application={adminEditModalApp}
        initialProducts={adminEditModalProducts}
        onClose={() => {
          setAdminEditModalApp(null);
          setAdminEditModalProducts([]);
        }}
        onSuccess={async (updatedApp) => {
          await fetchApplications();
          if (selectedApplication && (selectedApplication._id === updatedApp?._id || selectedApplication.id === updatedApp?._id)) {
            handleViewDetails(updatedApp._id);
          }
        }}
      />
    </div>
  );
};

export default Applications;