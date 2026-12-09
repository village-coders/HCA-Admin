import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import {
  X,
  Send,
  Clock,
  CheckCircle,
  AlertCircle,
  Edit3,
  Plus,
  Trash2,
  Loader2,
  User,
  Package,
  Factory,
  Globe2,
  Lock
} from 'lucide-react';

const baseUrl = import.meta.env.VITE_BASE_URL;

const FOOD_SAFETY_OPTIONS = ['HACCP', 'ISO-22000', 'GMP', 'QMS', 'Other'];
const MARKET_TYPE_OPTIONS = ['Food Service (Bulk)', 'Retail', 'Direct Marketing', 'Industry', 'Other'];
const BRAND_TYPE_OPTIONS = ['Owned', 'Private Label', 'Other'];
const YES_NO_NA_OPTIONS = ['yes', 'no', 'N/A'];
const GEOGRAPHIC_MARKET_OPTIONS = [
  'Within Nigeria',
  'North Africa',
  'West Africa',
  'Europe',
  'Gulf Countries',
  'Asia',
  'United States',
  'Worldwide',
  'Other'
];

const NIGERIAN_GEOPOLITICAL_DATA = {
  'North Central': ['Benue', 'Kogi', 'Kwara', 'Nasarawa', 'Niger', 'Plateau', 'FCT (Abuja)'],
  'North East': ['Adamawa', 'Bauchi', 'Borno', 'Gombe', 'Taraba', 'Yobe'],
  'North West': ['Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Sokoto', 'Zamfara'],
  'South East': ['Abia', 'Anambra', 'Ebonyi', 'Enugu', 'Imo'],
  'South South': ['Akwa Ibom', 'Bayelsa', 'Cross River', 'Delta', 'Edo', 'Rivers'],
  'South West': ['Ekiti', 'Lagos', 'Ogun', 'Ondo', 'Osun', 'Oyo']
};

const DOC_FIELDS = [
  { label: 'MANCAP Certificate', field: 'mancapDocument' },
  { label: 'NAFDAC Certificate', field: 'nafdacDocument' },
  { label: 'CAC Document', field: 'cacDocument' },
  { label: 'Company Profile', field: 'companyProfileDocument' },
  { label: 'Raw Materials List', field: 'rawMaterialsDocument' }
];

const resolveDocUrl = (filePath) => {
  if (!filePath || typeof filePath !== 'string') return '';
  const trimmed = filePath.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleanBase = (baseUrl || '').replace(/\/+$/, '');
  if (trimmed.startsWith('/api/files/')) {
    return `${cleanBase.replace(/\/api$/, '')}${trimmed}`;
  }
  if (trimmed.startsWith('/files/')) {
    return `${cleanBase}${trimmed}`;
  }
  return `${cleanBase}/files/${trimmed.replace(/^\/+/, '')}`;
};

const getToken = () => {
  try {
    return JSON.parse(localStorage.getItem('accessToken'));
  } catch {
    return null;
  }
};

export const RequestEditModal = ({ isOpen, application, onClose, onSuccess }) => {
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDetails('');
    }
  }, [isOpen, application?._id, application?.id]);

  if (!isOpen || !application) return null;

  const appId = application._id || application.id;
  const editReq = application.editRequest || {};
  const isPending = editReq.status === 'pending';
  const isRejected = editReq.status === 'rejected';
  const companyName = application.company?.companyName || application.companyName || 'Client';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (details.trim().length < 5) {
      toast.error('Please enter at least 5 characters describing what needs to be edited.');
      return;
    }

    setSubmitting(true);
    try {
      const token = getToken();
      const res = await axios.post(
        `${baseUrl}/applications/${appId}/edit-request`,
        { details: details.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Edit request sent to the client for approval.');
      if (onSuccess) onSuccess(res.data?.application || res.data);
      onClose();
    } catch (err) {
      console.error('Failed to send edit request:', err);
      toast.error(err.response?.data?.message || 'Failed to send edit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-[10000]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {isPending ? 'Pending Application Edit Request' : 'Request Permission to Edit Application'}
              </h3>
              <p className="text-xs text-gray-500">
                #{application.applicationNumber || appId?.slice(-8)} — {companyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {isPending ? (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
                  <Clock className="w-4 h-4" />
                  <span>Awaiting Client Response</span>
                </div>
                <p className="text-xs text-amber-700">
                  Requested by <strong>{editReq.requestedByName || 'Administrator'}</strong>
                  {editReq.requestedAt ? ` on ${new Date(editReq.requestedAt).toLocaleString()}` : ''}.
                </p>
                <div className="bg-white border border-amber-200 rounded-lg p-3 mt-2">
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Requested Changes</p>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{editReq.details}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">
                The client must accept this request before any administrator can modify the submitted application details.
              </p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-sm font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {isRejected && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-1">
                  <div className="flex items-center gap-2 text-red-800 font-semibold text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>Previous Edit Request Was Rejected</span>
                  </div>
                  {editReq.respondedAt && (
                    <p className="text-xs text-red-600">
                      Rejected by {editReq.respondedByName || 'Client'} on {new Date(editReq.respondedAt).toLocaleString()}
                    </p>
                  )}
                  {editReq.rejectionReason && (
                    <p className="text-sm text-red-700 mt-1">
                      <strong>Client reason:</strong> {editReq.rejectionReason}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Details of Changes to Edit <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={5}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Specify clearly which fields or details need to be updated and why (e.g., correct primary contact telephone number, add missing product name, update packaging facility address). This message will be shown to the client for approval."
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#00853b]/30 focus:border-[#00853b]"
                  disabled={submitting}
                  required
                />
                <p className="text-xs text-gray-500 mt-1.5">
                  The client will receive an email and portal prompt to accept or reject this request before editing is unlocked.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || details.trim().length < 5}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#00853b] text-white hover:bg-green-700 text-sm font-semibold disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {submitting ? 'Sending Request...' : 'Send Edit Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminEditApplicationModal = ({
  isOpen,
  application,
  initialProducts = [],
  onClose,
  onSuccess
}) => {
  const [activeTab, setActiveTab] = useState('contact');
  const [saving, setSaving] = useState(false);
  const [newProductInput, setNewProductInput] = useState('');
  const [formState, setFormState] = useState(null);
  const [docFiles, setDocFiles] = useState({});

  useEffect(() => {
    if (!isOpen || !application) return;

    const initialProductNames =
      Array.isArray(initialProducts) && initialProducts.length > 0
        ? initialProducts.map((p) => p.name).filter(Boolean)
        : Array.isArray(application.productList)
          ? application.productList.filter(Boolean)
          : [];

    const mfg = application.manufacturingFacility || {};
    const pkg = application.packagingPlant || {};
    const pc = application.primaryContact || {};
    const auth = application.authorizedBy || {};

    setFormState({
      description: application.description || '',
      hasAppliedBefore: application.hasAppliedBefore || 'no',
      previousHalalAgency: application.previousHalalAgency || '',
      hasBeenSupervisedBefore: application.hasBeenSupervisedBefore || 'no',
      supervisingHalalAgency: application.supervisingHalalAgency || '',
      foodSafetyPrograms: Array.isArray(application.foodSafetyPrograms) ? [...application.foodSafetyPrograms] : [],
      otherFoodSafetyProgram: application.otherFoodSafetyProgram || '',
      marketType: application.marketType || '',
      marketTypeOther: application.marketTypeOther || '',
      brandType: application.brandType || '',
      brandTypeOther: application.brandTypeOther || '',
      usesPorkOrDerivatives: application.usesPorkOrDerivatives || 'N/A',
      usesAnimalMeatOrDerivatives: application.usesAnimalMeatOrDerivatives || 'N/A',
      usesGelatinOrCapsule: application.usesGelatinOrCapsule || 'N/A',
      containsAlcohol: application.containsAlcohol || 'N/A',
      additivesOrFlavourContainAlcohol: application.additivesOrFlavourContainAlcohol || 'N/A',
      usesGlycerineOrDerivatives: application.usesGlycerineOrDerivatives || 'N/A',
      productList: initialProductNames,
      geographicMarkets: Array.isArray(application.geographicMarkets) ? [...application.geographicMarkets] : [],
      geographicMarketsOther: application.geographicMarketsOther || '',
      geopoliticalRegion: application.geopoliticalRegion || '',
      nigerianState: application.nigerianState || '',
      manufacturingFacility: {
        companyName: mfg.companyName || '',
        address: mfg.address || '',
        localGovtArea: mfg.localGovtArea || '',
        city: mfg.city || '',
        state: mfg.state || '',
        country: mfg.country || '',
        plantContact: mfg.plantContact || '',
        positionTitle: mfg.positionTitle || '',
        telephoneNo: mfg.telephoneNo || '',
        emailAddress: mfg.emailAddress || '',
        webAddress: mfg.webAddress || '',
        governmentPlantCode: mfg.governmentPlantCode || ''
      },
      additionalFacilities: Array.isArray(application.additionalFacilities)
        ? application.additionalFacilities.map((f) => ({
            companyName: f.companyName || '',
            address: f.address || '',
            localGovtArea: f.localGovtArea || '',
            city: f.city || '',
            state: f.state || '',
            country: f.country || '',
            plantContact: f.plantContact || '',
            positionTitle: f.positionTitle || '',
            telephoneNo: f.telephoneNo || '',
            emailAddress: f.emailAddress || ''
          }))
        : [],
      packagingPlant: {
        exists: Boolean(pkg.exists),
        companyName: pkg.companyName || '',
        address: pkg.address || '',
        localGovtArea: pkg.localGovtArea || '',
        city: pkg.city || '',
        state: pkg.state || '',
        country: pkg.country || '',
        plantContact: pkg.plantContact || '',
        positionTitle: pkg.positionTitle || '',
        telephoneNo: pkg.telephoneNo || '',
        emailAddress: pkg.emailAddress || ''
      },
      primaryContact: {
        name: pc.name || '',
        email: pc.email || '',
        positionTitle: pc.positionTitle || '',
        telephoneNo: pc.telephoneNo || ''
      },
      authorizedBy: {
        name: auth.name || '',
        positionTitle: auth.positionTitle || '',
        dateAuthorized: auth.dateAuthorized
          ? new Date(auth.dateAuthorized).toISOString().split('T')[0]
          : ''
      }
    });
    setDocFiles({});
    setNewProductInput('');
    setActiveTab('contact');
  }, [isOpen, application, initialProducts]);

  if (!isOpen || !application || !formState) return null;

  if (application.editRequest?.status !== 'approved') return null;

  const appId = application._id || application.id;
  const editReq = application.editRequest;

  const toggleCheckboxItem = (listField, value) => {
    setFormState((prev) => {
      const current = prev[listField] || [];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [listField]: next };
    });
  };

  const handleAddProduct = () => {
    const trimmed = newProductInput.trim();
    if (!trimmed) return;
    if (formState.productList.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      toast.info('Product is already in the list.');
      return;
    }
    setFormState((prev) => ({ ...prev, productList: [...prev.productList, trimmed] }));
    setNewProductInput('');
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const pc = formState.primaryContact;
    if (!pc.name.trim() || !pc.email.trim() || !pc.positionTitle.trim() || !pc.telephoneNo.trim()) {
      toast.error('All Primary Contact fields (Name, Email, Position/Title, Telephone) are required.');
      setActiveTab('contact');
      return;
    }

    if (formState.foodSafetyPrograms.length === 0) {
      toast.error('Select at least one Food Safety Program.');
      setActiveTab('contact');
      return;
    }

    setSaving(true);
    try {
      const token = getToken();
      const payload = new FormData();

      payload.append('description', formState.description);
      payload.append('hasAppliedBefore', formState.hasAppliedBefore);
      payload.append('previousHalalAgency', formState.hasAppliedBefore === 'yes' ? formState.previousHalalAgency : '');
      payload.append('hasBeenSupervisedBefore', formState.hasBeenSupervisedBefore);
      payload.append('supervisingHalalAgency', formState.hasBeenSupervisedBefore === 'yes' ? formState.supervisingHalalAgency : '');
      payload.append('foodSafetyPrograms', JSON.stringify(formState.foodSafetyPrograms));
      payload.append('otherFoodSafetyProgram', formState.otherFoodSafetyProgram);

      if (formState.marketType) payload.append('marketType', formState.marketType);
      payload.append('marketTypeOther', formState.marketTypeOther);
      if (formState.brandType) payload.append('brandType', formState.brandType);
      payload.append('brandTypeOther', formState.brandTypeOther);

      payload.append('usesPorkOrDerivatives', formState.usesPorkOrDerivatives);
      payload.append('usesAnimalMeatOrDerivatives', formState.usesAnimalMeatOrDerivatives);
      payload.append('usesGelatinOrCapsule', formState.usesGelatinOrCapsule);
      payload.append('containsAlcohol', formState.containsAlcohol);
      payload.append('additivesOrFlavourContainAlcohol', formState.additivesOrFlavourContainAlcohol);
      payload.append('usesGlycerineOrDerivatives', formState.usesGlycerineOrDerivatives);

      payload.append('productList', JSON.stringify(formState.productList));
      payload.append('geographicMarkets', JSON.stringify(formState.geographicMarkets));
      payload.append('geographicMarketsOther', formState.geographicMarketsOther);
      payload.append('geopoliticalRegion', formState.geopoliticalRegion);
      payload.append('nigerianState', formState.nigerianState);

      payload.append('manufacturingFacility', JSON.stringify(formState.manufacturingFacility));
      payload.append('additionalFacilities', JSON.stringify(formState.additionalFacilities));
      payload.append('packagingPlant', JSON.stringify(formState.packagingPlant));
      payload.append('primaryContact', JSON.stringify(formState.primaryContact));
      payload.append('authorizedBy', JSON.stringify(formState.authorizedBy));

      Object.entries(docFiles).forEach(([field, file]) => {
        if (file) payload.append(field, file);
      });

      const res = await axios.put(`${baseUrl}/applications/${appId}`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('Application updated successfully and re-locked.');
      if (onSuccess) onSuccess(res.data);
      onClose();
    } catch (err) {
      console.error('Failed to save edited application:', err);
      toast.error(err.response?.data?.message || 'Failed to update application');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'contact', label: 'Contact & History', icon: User },
    { id: 'products', label: 'Products & Composition', icon: Package },
    { id: 'facilities', label: 'Facilities & Packaging', icon: Factory },
    { id: 'markets', label: 'Markets & Documents', icon: Globe2 }
  ];

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#00853b]/30 focus:border-[#00853b]';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1';

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-[10000]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 text-[#00853b] flex items-center justify-center">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                Edit Application #{application.applicationNumber || appId?.slice(-8)}
              </h3>
              <p className="text-xs text-gray-500">
                {application.company?.companyName || 'Client Application'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Client-Approved Request Banner */}
        <div className="px-6 py-3 bg-emerald-50 border-b border-emerald-200 shrink-0">
          <div className="flex items-start gap-2.5">
            <CheckCircle className="w-4 h-4 text-[#00853b] mt-0.5 shrink-0" />
            <div className="text-xs text-emerald-900">
              <span className="font-bold">Approved Edit Request: </span>
              <span className="whitespace-pre-wrap">{editReq.details}</span>
              {editReq.respondedAt && (
                <span className="block text-[11px] text-emerald-700 mt-0.5">
                  Approved by {editReq.respondedByName || 'Client'} on {new Date(editReq.respondedAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 border-b border-gray-200 flex gap-4 overflow-x-auto shrink-0 bg-white">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-1 border-b-2 text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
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

        {/* Body */}
        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            {activeTab === 'contact' && (
              <>
                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Primary Contact</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Full Name *</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.primaryContact.name}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            primaryContact: { ...p.primaryContact, name: e.target.value }
                          }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Position / Title *</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.primaryContact.positionTitle}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            primaryContact: { ...p.primaryContact, positionTitle: e.target.value }
                          }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Email *</label>
                      <input
                        type="email"
                        className={inputCls}
                        value={formState.primaryContact.email}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            primaryContact: { ...p.primaryContact, email: e.target.value }
                          }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Telephone No. *</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.primaryContact.telephoneNo}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            primaryContact: { ...p.primaryContact, telephoneNo: e.target.value }
                          }))
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Authorized Signatory</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className={labelCls}>Authorized By (Name)</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.authorizedBy.name}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            authorizedBy: { ...p.authorizedBy, name: e.target.value }
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Position / Title</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.authorizedBy.positionTitle}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            authorizedBy: { ...p.authorizedBy, positionTitle: e.target.value }
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date Authorized</label>
                      <input
                        type="date"
                        className={inputCls}
                        value={formState.authorizedBy.dateAuthorized}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            authorizedBy: { ...p.authorizedBy, dateAuthorized: e.target.value }
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Halal History & Food Safety Programs</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Applied for Halal Certification Before?</label>
                      <select
                        className={inputCls}
                        value={formState.hasAppliedBefore}
                        onChange={(e) => setFormState((p) => ({ ...p, hasAppliedBefore: e.target.value }))}
                      >
                        {YES_NO_NA_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                    {formState.hasAppliedBefore === 'yes' && (
                      <div>
                        <label className={labelCls}>Previous Halal Agency</label>
                        <input
                          type="text"
                          className={inputCls}
                          value={formState.previousHalalAgency}
                          onChange={(e) => setFormState((p) => ({ ...p, previousHalalAgency: e.target.value }))}
                        />
                      </div>
                    )}
                    <div>
                      <label className={labelCls}>Factory Supervised Before?</label>
                      <select
                        className={inputCls}
                        value={formState.hasBeenSupervisedBefore}
                        onChange={(e) => setFormState((p) => ({ ...p, hasBeenSupervisedBefore: e.target.value }))}
                      >
                        {YES_NO_NA_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                    {formState.hasBeenSupervisedBefore === 'yes' && (
                      <div>
                        <label className={labelCls}>Supervising Halal Agency</label>
                        <input
                          type="text"
                          className={inputCls}
                          value={formState.supervisingHalalAgency}
                          onChange={(e) => setFormState((p) => ({ ...p, supervisingHalalAgency: e.target.value }))}
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className={labelCls}>Food Safety Programs *</label>
                    <div className="flex flex-wrap gap-3 mt-1">
                      {FOOD_SAFETY_OPTIONS.map((prog) => (
                        <label key={prog} className="inline-flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formState.foodSafetyPrograms.includes(prog)}
                            onChange={() => toggleCheckboxItem('foodSafetyPrograms', prog)}
                            className="rounded border-gray-300 text-[#00853b]"
                          />
                          <span>{prog}</span>
                        </label>
                      ))}
                    </div>
                    {formState.foodSafetyPrograms.includes('Other') && (
                      <input
                        type="text"
                        placeholder="Specify other food safety program"
                        className={`${inputCls} mt-2`}
                        value={formState.otherFoodSafetyProgram}
                        onChange={(e) => setFormState((p) => ({ ...p, otherFoodSafetyProgram: e.target.value }))}
                      />
                    )}
                  </div>

                  <div>
                    <label className={labelCls}>Additional Notes / Description</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={formState.description}
                      onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'products' && (
              <>
                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-bold text-gray-800">Products Under This Application</h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add product name..."
                      className={inputCls}
                      value={newProductInput}
                      onChange={(e) => setNewProductInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddProduct();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddProduct}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#00853b] text-white text-sm font-semibold hover:bg-green-700 shrink-0"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {formState.productList.length > 0 ? (
                      formState.productList.map((name, idx) => (
                        <span
                          key={`${name}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gray-300 text-sm text-gray-800"
                        >
                          <span>{name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                productList: p.productList.filter((_, i) => i !== idx)
                              }))
                            }
                            className="text-red-500 hover:text-red-700"
                            title="Remove product"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))
                    ) : (
                      <p className="text-xs text-gray-500 italic">No products listed.</p>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Market & Brand</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Market Type</label>
                      <select
                        className={inputCls}
                        value={formState.marketType}
                        onChange={(e) => setFormState((p) => ({ ...p, marketType: e.target.value }))}
                      >
                        <option value="">Select Market Type</option>
                        {MARKET_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      {formState.marketType === 'Other' && (
                        <input
                          type="text"
                          placeholder="Specify other market type"
                          className={`${inputCls} mt-2`}
                          value={formState.marketTypeOther}
                          onChange={(e) => setFormState((p) => ({ ...p, marketTypeOther: e.target.value }))}
                        />
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Brand Type</label>
                      <select
                        className={inputCls}
                        value={formState.brandType}
                        onChange={(e) => setFormState((p) => ({ ...p, brandType: e.target.value }))}
                      >
                        <option value="">Select Brand Type</option>
                        {BRAND_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      {formState.brandType === 'Other' && (
                        <input
                          type="text"
                          placeholder="Specify other brand type"
                          className={`${inputCls} mt-2`}
                          value={formState.brandTypeOther}
                          onChange={(e) => setFormState((p) => ({ ...p, brandTypeOther: e.target.value }))}
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Product Composition Questions</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { label: 'Uses pork or pork derivatives?', field: 'usesPorkOrDerivatives' },
                      { label: 'Uses animal meat or derivatives?', field: 'usesAnimalMeatOrDerivatives' },
                      { label: 'Uses gelatin or capsule?', field: 'usesGelatinOrCapsule' },
                      { label: 'Contains alcohol?', field: 'containsAlcohol' },
                      { label: 'Additives / flavour contain alcohol?', field: 'additivesOrFlavourContainAlcohol' },
                      { label: 'Uses glycerine or derivatives?', field: 'usesGlycerineOrDerivatives' }
                    ].map((item) => (
                      <div key={item.field}>
                        <label className={labelCls}>{item.label}</label>
                        <select
                          className={inputCls}
                          value={formState[item.field]}
                          onChange={(e) => setFormState((p) => ({ ...p, [item.field]: e.target.value }))}
                        >
                          {YES_NO_NA_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'facilities' && (
              <>
                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Manufacturing Facility</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      ['Company / Plant Name', 'companyName'],
                      ['Address', 'address'],
                      ['Local Govt. Area', 'localGovtArea'],
                      ['City', 'city'],
                      ['State', 'state'],
                      ['Country', 'country'],
                      ['Plant Contact', 'plantContact'],
                      ['Position / Title', 'positionTitle'],
                      ['Telephone No.', 'telephoneNo'],
                      ['Email Address', 'emailAddress'],
                      ['Web Address', 'webAddress'],
                      ['Government Plant Code', 'governmentPlantCode']
                    ].map(([label, key]) => (
                      <div key={key}>
                        <label className={labelCls}>{label}</label>
                        <input
                          type="text"
                          className={inputCls}
                          value={formState.manufacturingFacility[key]}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              manufacturingFacility: { ...p.manufacturingFacility, [key]: e.target.value }
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-gray-800">Additional Manufacturing Locations</h4>
                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({
                          ...p,
                          additionalFacilities: [
                            ...p.additionalFacilities,
                            {
                              companyName: '',
                              address: '',
                              localGovtArea: '',
                              city: '',
                              state: '',
                              country: '',
                              plantContact: '',
                              positionTitle: '',
                              telephoneNo: '',
                              emailAddress: ''
                            }
                          ]
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Location
                    </button>
                  </div>

                  {formState.additionalFacilities.length === 0 ? (
                    <p className="text-xs text-gray-500 italic">No additional manufacturing locations.</p>
                  ) : (
                    formState.additionalFacilities.map((fac, idx) => (
                      <div key={idx} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-700">Location #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                additionalFacilities: p.additionalFacilities.filter((_, i) => i !== idx)
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {[
                            ['Company / Plant Name', 'companyName'],
                            ['Address', 'address'],
                            ['Local Govt. Area', 'localGovtArea'],
                            ['City', 'city'],
                            ['State', 'state'],
                            ['Country', 'country'],
                            ['Plant Contact', 'plantContact'],
                            ['Position / Title', 'positionTitle'],
                            ['Telephone No.', 'telephoneNo'],
                            ['Email Address', 'emailAddress']
                          ].map(([label, key]) => (
                            <div key={key}>
                              <label className={labelCls}>{label}</label>
                              <input
                                type="text"
                                className={inputCls}
                                value={fac[key]}
                                onChange={(e) =>
                                  setFormState((p) => ({
                                    ...p,
                                    additionalFacilities: p.additionalFacilities.map((item, i) =>
                                      i === idx ? { ...item, [key]: e.target.value } : item
                                    )
                                  }))
                                }
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.packagingPlant.exists}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          packagingPlant: { ...p.packagingPlant, exists: e.target.checked }
                        }))
                      }
                      className="rounded border-gray-300 text-[#00853b]"
                    />
                    <span>Separate Packaging Plant</span>
                  </label>

                  {formState.packagingPlant.exists && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        ['Company / Plant Name', 'companyName'],
                        ['Address', 'address'],
                        ['Local Govt. Area', 'localGovtArea'],
                        ['City', 'city'],
                        ['State', 'state'],
                        ['Country', 'country'],
                        ['Plant Contact', 'plantContact'],
                        ['Position / Title', 'positionTitle'],
                        ['Telephone No.', 'telephoneNo'],
                        ['Email Address', 'emailAddress']
                      ].map(([label, key]) => (
                        <div key={key}>
                          <label className={labelCls}>{label}</label>
                          <input
                            type="text"
                            className={inputCls}
                            value={formState.packagingPlant[key]}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                packagingPlant: { ...p.packagingPlant, [key]: e.target.value }
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'markets' && (
              <>
                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Geographic Markets</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
                    {GEOGRAPHIC_MARKET_OPTIONS.map((market) => (
                      <label key={market} className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formState.geographicMarkets.includes(market)}
                          onChange={() => toggleCheckboxItem('geographicMarkets', market)}
                          className="rounded border-gray-300 text-[#00853b]"
                        />
                        <span>{market}</span>
                      </label>
                    ))}
                  </div>

                  {formState.geographicMarkets.includes('Within Nigeria') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className={labelCls}>Geopolitical Region</label>
                        <select
                          className={inputCls}
                          value={formState.geopoliticalRegion}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              geopoliticalRegion: e.target.value,
                              nigerianState: ''
                            }))
                          }
                        >
                          <option value="">Select Region</option>
                          {Object.keys(NIGERIAN_GEOPOLITICAL_DATA).map((region) => (
                            <option key={region} value={region}>{region}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>State</label>
                        <select
                          className={inputCls}
                          value={formState.nigerianState}
                          onChange={(e) => setFormState((p) => ({ ...p, nigerianState: e.target.value }))}
                          disabled={!formState.geopoliticalRegion}
                        >
                          <option value="">Select State</option>
                          {(NIGERIAN_GEOPOLITICAL_DATA[formState.geopoliticalRegion] || []).map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {formState.geographicMarkets.includes('Other') && (
                    <div>
                      <label className={labelCls}>Other Geographic Market</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={formState.geographicMarketsOther}
                        onChange={(e) => setFormState((p) => ({ ...p, geographicMarketsOther: e.target.value }))}
                      />
                    </div>
                  )}
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-gray-800">Supporting Documents (Optional Replacement, up to 20MB)</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {DOC_FIELDS.map((doc) => {
                      const currentUrl = application[doc.field] ? resolveDocUrl(application[doc.field]) : '';
                      const pendingFile = docFiles[doc.field];
                      return (
                        <div key={doc.field} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-700">{doc.label}</span>
                            {currentUrl && (
                              <a
                                href={currentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-blue-600 hover:underline"
                              >
                                View Current
                              </a>
                            )}
                          </div>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file && file.size > 20 * 1024 * 1024) {
                                toast.error(`File "${file.name}" exceeds the 20MB limit.`);
                                e.target.value = '';
                                return;
                              }
                              setDocFiles((p) => ({ ...p, [doc.field]: file || null }));
                            }}
                            className="block w-full text-xs text-gray-600"
                          />
                          {pendingFile && (
                            <p className="text-[11px] text-emerald-700 font-medium">
                              Selected replacement: {pendingFile.name}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-gray-400" />
              <span>Saving changes will complete this approved edit request and re-lock the application.</span>
            </p>
            <div className="flex items-center gap-3 justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#00853b] text-white hover:bg-green-700 text-sm font-semibold disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                {saving ? 'Saving Edits...' : 'Save Application Edits'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
