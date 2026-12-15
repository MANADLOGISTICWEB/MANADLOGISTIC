import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import {
  CustomerInquiry,
  exportInquiriesToCsv,
  INQUIRY_STATUS_OPTIONS,
  InquiryStatus,
} from '../data/inquiryUtils';
import {
  deleteLocalInquiry,
  loadBuiltInTemplateShipments,
  readLocalInquiries,
  readLocalTrackingStore,
  removeLocalTrackingEntry,
  updateLocalInquiryStatus,
  writeLocalTrackingEntries,
} from '../data/localStore';
import {
  buildEntryFromTemplateFields,
  decodeSpreadsheetBytes,
  exportShipmentsToCsv,
  normalizeAwb,
  parseTrackingCsv,
  parseTrackingTableRows,
  ShipmentTrackingEntry,
} from '../data/trackingUtils';

interface DispatchUploadPortalProps {
  authToken: string | null;
  onAuthTokenChange: (token: string | null) => void;
  onPreviewAwb: (awb: string) => void;
}

const STATUS_OPTIONS = [
  'Booked',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivery Completed',
  'RTO - Delivered',
  'On Hold / Exception',
];

const ZONE_OPTIONS = [
  'West',
  'Central',
  'East',
  'North 1',
  'North 2',
  'North East',
  'South 1',
  'South 2',
];

function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DispatchUploadPortal({
  authToken,
  onAuthTokenChange,
  onPreviewAwb,
}: DispatchUploadPortalProps) {
  const [authMode, setAuthMode] = useState<'loading' | 'unclaimed' | 'claimed' | 'env'>('loading');
  const [storageMode, setStorageMode] = useState<'supabase' | 'local'>('local');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'tracking' | 'inquiries'>('tracking');

  const [records, setRecords] = useState<ShipmentTrackingEntry[]>([]);
  const [listFilter, setListFilter] = useState('');
  const [loadingList, setLoadingList] = useState(false);

  // Customer quote inquiries inbox
  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [inquiryFilter, setInquiryFilter] = useState('');

  // CSV / XLSX staging
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [stagedRecords, setStagedRecords] = useState<ShipmentTrackingEntry[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [scientificCount, setScientificCount] = useState(0);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);

  // Quick single-shipment entry form aligned with 22-column MANAD template
  const [formAwb, setFormAwb] = useState('');
  const [formStatus, setFormStatus] = useState('In Transit');
  const [formPartner, setFormPartner] = useState('MANAD LG');
  const [formServiceMode, setFormServiceMode] = useState('Express');
  const [formPickupDate, setFormPickupDate] = useState('');
  const [formEta, setFormEta] = useState('');
  const [formZone, setFormZone] = useState('West');
  const [formOda, setFormOda] = useState('Standard');

  const [formFromContact, setFormFromContact] = useState('');
  const [formFromCity, setFormFromCity] = useState('Mumbai');
  const [formFromPin, setFormFromPin] = useState('400078');
  const [formFromPhone, setFormFromPhone] = useState('');
  const [formFromAddress, setFormFromAddress] = useState('');

  const [formToContact, setFormToContact] = useState('');
  const [formToCity, setFormToCity] = useState('');
  const [formToPin, setFormToPin] = useState('');
  const [formToPhone, setFormToPhone] = useState('');
  const [formToAddress, setFormToAddress] = useState('');

  const [formMaterial, setFormMaterial] = useState('Document');
  const [formParcels, setFormParcels] = useState('1');
  const [formRemark, setFormRemark] = useState('');
  const [formCustody, setFormCustody] = useState('');
  const [singleFormMsg, setSingleFormMsg] = useState<string | null>(null);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/tracking/admin/status', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!res.ok) throw new Error('Status unavailable');
      const data = (await res.json()) as {
        authMode: 'unclaimed' | 'claimed' | 'env';
        authenticated: boolean;
        storageMode?: 'supabase' | 'local';
      };
      setAuthMode(data.authMode);
      if (data.storageMode) {
        setStorageMode(data.storageMode);
      }
      if (authToken && !data.authenticated) {
        onAuthTokenChange(null);
      }
    } catch {
      setAuthMode('claimed');
    }
  }, [authToken, onAuthTokenChange]);

  const fetchAdminList = useCallback(async () => {
    if (!authToken) return;
    setLoadingList(true);
    try {
      const res = await fetch('/api/tracking/admin/list', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        return;
      }
      const data = (await res.json()) as {
        records?: ShipmentTrackingEntry[];
        storageMode?: 'supabase' | 'local';
        error?: string;
      };
      if (!res.ok) {
        setCsvErrors([data.error || 'Could not load tracking records.']);
        return;
      }
      if (data.storageMode) {
        setStorageMode(data.storageMode);
      }
      const serverItems = Array.isArray(data.records) ? data.records : [];
      if (data.storageMode === 'supabase') {
        setRecords(serverItems);
        return;
      }
      const localMap = readLocalTrackingStore();
      const mergedMap = new Map<string, ShipmentTrackingEntry>();
      for (const item of serverItems) mergedMap.set(normalizeAwb(item.awb), item);
      for (const item of Object.values(localMap)) mergedMap.set(normalizeAwb(item.awb), item);
      setRecords(
        Array.from(mergedMap.values()).sort((a, b) =>
          (b.updatedAt || '').localeCompare(a.updatedAt || '')
        )
      );
    } catch {
      setRecords(Object.values(readLocalTrackingStore()));
    } finally {
      setLoadingList(false);
    }
  }, [authToken, onAuthTokenChange]);

  const fetchInquiriesList = useCallback(async () => {
    if (!authToken) return;
    setLoadingInquiries(true);
    try {
      const res = await fetch('/api/inquiries/admin/list', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        return;
      }
      const data = (await res.json()) as { inquiries?: CustomerInquiry[] };
      const serverItems = Array.isArray(data.inquiries) ? data.inquiries : [];
      const localItems = readLocalInquiries();
      const mergedMap = new Map<string, CustomerInquiry>();
      for (const item of localItems) mergedMap.set(item.referenceId.toUpperCase(), item);
      for (const item of serverItems) mergedMap.set(item.referenceId.toUpperCase(), item);
      setInquiries(
        Array.from(mergedMap.values()).sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || '')
        )
      );
    } catch {
      setInquiries(readLocalInquiries());
    } finally {
      setLoadingInquiries(false);
    }
  }, [authToken, onAuthTokenChange]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  useEffect(() => {
    if (authToken) {
      void fetchAdminList();
      void fetchInquiriesList();
    }
  }, [authToken, fetchAdminList, fetchInquiriesList]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setAuthError('Please enter your staff upload passcode.');
      return;
    }

    setAuthBusy(true);
    try {
      const endpoint =
        authMode === 'unclaimed' ? '/api/tracking/admin/claim' : '/api/tracking/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = (await res.json()) as { token?: string; authMode?: 'claimed'; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      if (data.authMode) setAuthMode(data.authMode);
      onAuthTokenChange(data.token);
      setPasscodeInput('');
    } catch {
      setAuthError('Could not connect to tracking portal service.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    setUploadStatusMsg(null);
    setCsvErrors([]);
    setScientificCount(0);
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.xlsx')) {
        const rows = await readSheet(file);
        const parsed = parseTrackingTableRows(rows);
        setStagedRecords(parsed.records);
        setCsvErrors(parsed.errors);
        setScientificCount(parsed.scientificNotationCount);
      } else if (lower.endsWith('.csv') || file.type.includes('csv') || file.type === 'text/plain') {
        const buf = await file.arrayBuffer();
        const text = decodeSpreadsheetBytes(new Uint8Array(buf));
        const parsed = parseTrackingCsv(text);
        setStagedRecords(parsed.records);
        setCsvErrors(parsed.errors);
        setScientificCount(parsed.scientificNotationCount);
      } else {
        setStagedRecords([]);
        setCsvErrors([
          'Unsupported file format. Please upload an Excel (.xlsx) or CSV (.csv) file.',
        ]);
      }
    } catch {
      setStagedRecords([]);
      setCsvErrors([
        'Could not read the selected file. Check that it is a valid .xlsx or .csv file matching the MANAD template.',
      ]);
    } finally {
      e.target.value = '';
    }
  };

  const handlePublishStaged = async () => {
    if (!authToken || stagedRecords.length === 0) return;
    setUploadBusy(true);
    setUploadStatusMsg(null);
    setCsvErrors([]);
    try {
      const res = await fetch('/api/tracking/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ records: stagedRecords }),
      });
      const data = (await res.json()) as {
        uploadedCount?: number;
        createdCount?: number;
        updatedCount?: number;
        totalRecords?: number;
        storageMode?: 'supabase' | 'local';
        error?: string;
      };
      if (!res.ok) {
        setCsvErrors([data.error || 'Upload failed.']);
        return;
      }
      if (data.storageMode !== 'supabase') {
        writeLocalTrackingEntries(stagedRecords);
      }
      setUploadStatusMsg(
        `Published ${data.uploadedCount ?? stagedRecords.length} shipments (${data.storageMode === 'supabase' ? 'Synced to Supabase' : `${data.createdCount ?? 0} new, ${data.updatedCount ?? 0} updated`}). Total live: ${data.totalRecords ?? '—'}.`
      );
      setStagedRecords([]);
      setCsvFileName(null);
      setScientificCount(0);
      await fetchAdminList();
    } catch {
      writeLocalTrackingEntries(stagedRecords);
      setUploadStatusMsg(
        `Saved ${stagedRecords.length} shipments locally in this browser for instant lookup.`
      );
      await fetchAdminList();
    } finally {
      setUploadBusy(false);
    }
  };

  const handleSyncTemplate = async () => {
    if (!authToken) return;
    setUploadBusy(true);
    setUploadStatusMsg(null);
    setCsvErrors([]);
    try {
      const templateRows = await loadBuiltInTemplateShipments();
      if (templateRows.length === 0) {
        setCsvErrors(['Could not load built-in template CSV.']);
        return;
      }
      const res = await fetch('/api/tracking/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ records: templateRows }),
      });
      const data = (await res.json()) as {
        uploadedCount?: number;
        storageMode?: 'supabase' | 'local';
        error?: string;
      };
      if (!res.ok) {
        setCsvErrors([data.error || 'Could not import built-in template.']);
        return;
      }
      if (data.storageMode !== 'supabase') {
        writeLocalTrackingEntries(templateRows);
      }
      setUploadStatusMsg(
        `Imported ${data.uploadedCount ?? templateRows.length} built-in template rows into ${data.storageMode === 'supabase' ? 'Supabase shipments table' : 'live tracking'}.`
      );
      await fetchAdminList();
    } catch {
      setCsvErrors(['Could not import built-in template.']);
    } finally {
      setUploadBusy(false);
    }
  };

  const handleSingleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSingleFormMsg(null);

    const cleanAwb = normalizeAwb(formAwb);
    if (!cleanAwb || !formFromCity.trim() || !formToCity.trim()) {
      setSingleFormMsg('Please enter TRACK ID, From City, and To City.');
      return;
    }

    const todayStr = new Date()
      .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
      .replace(/\//g, '-');

    const entry = buildEntryFromTemplateFields({
      parcelPickedUpDate: formPickupDate.trim() || todayStr,
      fromContactName: formFromContact.trim(),
      fromAddress: formFromAddress.trim(),
      fromCity: formFromCity.trim(),
      fromPincode: formFromPin.trim(),
      fromPhoneNumber: formFromPhone.trim(),
      toContactName: formToContact.trim(),
      toAddress: formToAddress.trim(),
      toCity: formToCity.trim(),
      toPincode: formToPin.trim(),
      toPhoneNumber: formToPhone.trim(),
      material: formMaterial.trim() || 'Parcel',
      courierPartner: formPartner.trim() || 'MANAD LG',
      awb: cleanAwb,
      boxes: formParcels.trim() || '1',
      serviceMode: formServiceMode.trim() || 'Express',
      zone: formZone,
      odaLocation: formOda,
      eta: formEta.trim() || 'In Progress',
      remarks: formRemark.trim(),
      currentStatus: formStatus,
      custodyConfirmedBy: formCustody.trim(),
      isSample: false,
    });

    try {
      const res = await fetch('/api/tracking/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ records: [entry] }),
      });
      const data = (await res.json()) as { storageMode?: 'supabase' | 'local'; error?: string };
      if (!res.ok) {
        setSingleFormMsg(data.error || 'Could not save tracking record.');
        return;
      }
      if (data.storageMode !== 'supabase') {
        writeLocalTrackingEntries([entry]);
      }
      setSingleFormMsg(
        `Saved TRACK ID ${cleanAwb}${data.storageMode === 'supabase' ? ' to Supabase' : ''}. Live for customer lookup across devices now.`
      );
      await fetchAdminList();
    } catch {
      writeLocalTrackingEntries([entry]);
      setSingleFormMsg(`Saved TRACK ID ${cleanAwb} in browser storage.`);
      await fetchAdminList();
    }
  };

  const handleLoadIntoForm = (entry: ShipmentTrackingEntry) => {
    setFormAwb(entry.awb);
    setFormStatus(entry.currentStatus);
    setFormPartner(entry.courierPartner);
    setFormServiceMode(entry.serviceMode);
    setFormPickupDate(entry.parcelPickedUpDate);
    setFormEta(entry.eta);
    setFormZone(entry.zone || 'West');
    setFormOda(entry.odaLocation || 'Standard');

    setFormFromContact(entry.fromContactName);
    setFormFromCity(entry.fromCity);
    setFormFromPin(entry.fromPincode);
    setFormFromPhone(entry.fromPhoneNumber);
    setFormFromAddress(entry.fromAddress);

    setFormToContact(entry.toContactName);
    setFormToCity(entry.toCity);
    setFormToPin(entry.toPincode);
    setFormToPhone(entry.toPhoneNumber);
    setFormToAddress(entry.toAddress);

    setFormMaterial(entry.material);
    setFormParcels(entry.boxes);
    setFormRemark(entry.remarks);
    setFormCustody(entry.custodyConfirmedBy);
    setSingleFormMsg(null);
  };

  const handleDeleteAwb = async (entry: ShipmentTrackingEntry) => {
    if (!authToken) return;
    if (storageMode !== 'supabase') {
      removeLocalTrackingEntry(entry.awb);
    }
    try {
      const res = await fetch(`/api/tracking/admin/${encodeURIComponent(entry.awb)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setCsvErrors([data.error || 'Could not delete AWB record.']);
      }
      await fetchAdminList();
    } catch {
      await fetchAdminList();
    }
  };

  const handleUpdateInquiryStatus = async (referenceId: string, status: InquiryStatus) => {
    if (!authToken) return;
    updateLocalInquiryStatus(referenceId, status);
    setInquiries((prev) =>
      prev.map((item) => (item.referenceId === referenceId ? { ...item, status } : item))
    );
    try {
      await fetch(`/api/inquiries/admin/${encodeURIComponent(referenceId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
    } catch {
      // local update already applied
    }
  };

  const handleDeleteInquiry = async (referenceId: string) => {
    if (!authToken) return;
    deleteLocalInquiry(referenceId);
    setInquiries((prev) => prev.filter((item) => item.referenceId !== referenceId));
    try {
      await fetch(`/api/inquiries/admin/${encodeURIComponent(referenceId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // local removal already applied
    }
  };

  const filteredRecords = records.filter((r) => {
    const q = listFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      r.awb.toLowerCase().includes(q) ||
      r.fromCity.toLowerCase().includes(q) ||
      r.toCity.toLowerCase().includes(q) ||
      r.toContactName.toLowerCase().includes(q) ||
      r.courierPartner.toLowerCase().includes(q) ||
      r.material.toLowerCase().includes(q) ||
      r.currentStatus.toLowerCase().includes(q)
    );
  });

  const filteredInquiries = inquiries.filter((inq) => {
    const q = inquiryFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      inq.referenceId.toLowerCase().includes(q) ||
      inq.name.toLowerCase().includes(q) ||
      inq.mobile.toLowerCase().includes(q) ||
      inq.email.toLowerCase().includes(q) ||
      inq.pickup.toLowerCase().includes(q) ||
      inq.delivery.toLowerCase().includes(q) ||
      (inq.materialDetails || '').toLowerCase().includes(q) ||
      inq.status.toLowerCase().includes(q)
    );
  });

  const newInquiriesCount = inquiries.filter((i) => i.status === 'New').length;

  if (!authToken) {
    return (
      <form
        onSubmit={handleAuthSubmit}
        className="p-6 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
            Staff Dispatch Portal
          </span>
          <h3 className="font-headline text-title-lg text-deep-navy">
            {authMode === 'unclaimed'
              ? 'Create Your Staff Passcode (First-Time Setup)'
              : 'Sign In to Manage Tracking & Customer Inquiries'}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {authMode === 'unclaimed'
              ? 'Choose a 6+ character staff passcode to protect daily tracking sheet uploads and the customer quote inquiries inbox.'
              : 'Enter your MANAD staff passcode to upload Excel/CSV tracking sheets or manage submitted customer quote enquiries.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder={
              authMode === 'unclaimed'
                ? 'Choose a staff passcode (min 6 chars)'
                : 'Enter staff passcode'
            }
            aria-label="Staff Dispatch Passcode"
            className="flex-1 px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-body text-body-md focus:border-light-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={authBusy || authMode === 'loading'}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary font-body text-label-md font-semibold hover:bg-deep-navy transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lock_open
            </span>
            <span>
              {authBusy
                ? 'Verifying…'
                : authMode === 'unclaimed'
                  ? 'Set Passcode & Open Portal'
                  : 'Sign In to Staff Portal'}
            </span>
          </button>
        </div>

        {authError && (
          <p role="alert" className="font-body text-body-sm text-light-error font-medium">
            {authError}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="p-6 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-6">
      {/* Header + Template Download & Export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-light-outline-variant">
        <div className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-success uppercase tracking-wider font-semibold">
            {storageMode === 'supabase'
              ? 'Connected to Supabase Multi-Device Database'
              : 'Authenticated Dispatch Operations'}
          </span>
          <h3 className="font-headline text-title-lg text-deep-navy">
            Daily Tracking Upload &amp; MANAD Sheet Manager
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Built directly on your 22-column{' '}
            <span className="font-mono text-deep-navy">MANAD_Tracking_Upload_Template</span>{' '}
            schema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeTab === 'tracking' ? (
            <>
              <a
                href="/assets/aistudio/MANAD_Tracking_Upload_Template_919d6338.csv"
                download="MANAD_Tracking_Upload_Template.csv"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  download
                </span>
                <span>Download Template</span>
              </a>

              <button
                type="button"
                onClick={() => void handleSyncTemplate()}
                disabled={uploadBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  cloud_upload
                </span>
                <span>Import Built-In Template</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    `MANAD_Shipments_${new Date().toISOString().slice(0, 10)}.csv`,
                    exportShipmentsToCsv(records)
                  )
                }
                disabled={records.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  table_view
                </span>
                <span>Export Current Sheet</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void fetchInquiriesList()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  refresh
                </span>
                <span>Refresh Inbox</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    `MANAD_Customer_Inquiries_${new Date().toISOString().slice(0, 10)}.csv`,
                    exportInquiriesToCsv(inquiries)
                  )
                }
                disabled={inquiries.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  download
                </span>
                <span>Export Inquiries (.csv)</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onAuthTokenChange(null)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-supporting-grey hover:text-deep-navy font-body text-label-sm whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Portal Section Switcher */}
      <div
        role="tablist"
        aria-label="Staff Portal Sections"
        className="inline-flex flex-wrap items-center gap-2 p-1 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant self-start"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tracking'}
          onClick={() => setActiveTab('tracking')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md font-body text-label-md font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'tracking'
              ? 'bg-deep-navy text-pure-white'
              : 'text-deep-navy hover:bg-light-primary-container'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            local_shipping
          </span>
          <span>Daily Tracking Upload ({records.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inquiries'}
          onClick={() => {
            setActiveTab('inquiries');
            void fetchInquiriesList();
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md font-body text-label-md font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'inquiries'
              ? 'bg-deep-navy text-pure-white'
              : 'text-deep-navy hover:bg-light-primary-container'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            inbox
          </span>
          <span>
            Customer Quote Inquiries ({inquiries.length}
            {newInquiriesCount > 0 ? ` · ${newInquiriesCount} New` : ''})
          </span>
        </button>
      </div>

      {activeTab === 'inquiries' ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-headline text-title-md text-deep-navy">
                Submitted Customer Quote Inquiries
              </h4>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Every submission from the Get a Quote form below appears here automatically with Box
                count, Dimensions, and Material Specification.
              </p>
            </div>
            <input
              type="text"
              value={inquiryFilter}
              onChange={(e) => setInquiryFilter(e.target.value)}
              placeholder="Filter by Ref ID, name, mobile, pincode…"
              className="sm:w-72 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="bg-deep-navy text-pure-white font-body text-label-sm">
                  <th className="py-2.5 px-3">Ref ID &amp; Date</th>
                  <th className="py-2.5 px-3">Customer Contact</th>
                  <th className="py-2.5 px-3">Route &amp; Service</th>
                  <th className="py-2.5 px-3 text-golden-yellow">
                    Material Specification / Details
                  </th>
                  <th className="py-2.5 px-3">Boxes / Dimensions / Wt</th>
                  <th className="py-2.5 px-3">Notes</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Reply / Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {loadingInquiries ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-supporting-grey">
                      Loading customer inquiries…
                    </td>
                  </tr>
                ) : filteredInquiries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-supporting-grey">
                      No customer quote inquiries received yet. Submissions from the Quote Form will
                      appear here instantly.
                    </td>
                  </tr>
                ) : (
                  filteredInquiries.map((inq) => {
                    const waDigits = inq.mobile.replace(/\D/g, '');
                    const waNum = waDigits.length === 10 ? `91${waDigits}` : waDigits;
                    const waReplyText = encodeURIComponent(
                      `Hello ${inq.name}, thank you for your MANAD shipment enquiry (${inq.referenceId}) for ${inq.pickup} to ${inq.delivery} (${inq.boxes} box${inq.boxes === '1' ? '' : 'es'}${inq.dimensionsText ? `, ${inq.dimensionsText}` : ''}). Here is our quotation:`
                    );
                    const mailSubject = encodeURIComponent(
                      `Quotation for MANAD Enquiry ${inq.referenceId} (${inq.pickup} to ${inq.delivery})`
                    );
                    return (
                      <tr key={inq.referenceId} className="hover:bg-light-background align-top">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-deep-navy">
                            {inq.referenceId}
                          </div>
                          <div className="text-supporting-grey font-mono text-label-sm">
                            {new Date(inq.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-deep-navy">{inq.name}</div>
                          <div className="font-mono text-light-on-surface-variant">
                            {inq.mobile}
                          </div>
                          <div className="text-supporting-grey">{inq.email}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-deep-navy">
                            {inq.pickup} → {inq.delivery}
                          </div>
                          <div className="text-supporting-grey">{inq.shipmentType}</div>
                        </td>
                        <td className="py-3 px-3 max-w-[220px] bg-warning-container/20">
                          <div className="font-semibold text-deep-navy">
                            {inq.materialDetails || 'Not specified'}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono font-medium text-deep-navy">
                            {inq.boxes || '1'} Box{inq.boxes === '1' ? '' : 'es'}
                          </div>
                          <div className="font-mono text-light-on-surface-variant text-label-sm">
                            {inq.dimensionsText || 'Dims: N/A'}
                          </div>
                          {inq.volumetricWeightKg ? (
                            <div className="font-mono text-light-primary text-label-sm">
                              Vol: {inq.volumetricWeightKg.toFixed(2)} Kg
                              {inq.chargeableWeightKg
                                ? ` · Chg: ${inq.chargeableWeightKg.toFixed(2)} Kg`
                                : ''}
                            </div>
                          ) : null}
                          {inq.weight && (
                            <div className="text-supporting-grey">Dead Wt: {inq.weight}</div>
                          )}
                          {inq.estimatedCostInr ? (
                            <div className="font-mono font-semibold text-deep-navy text-label-sm">
                              Est: Rs.{' '}
                              {inq.estimatedCostInr.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <div className="text-deep-navy line-clamp-3" title={inq.message}>
                            {inq.message || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            aria-label={`Status for ${inq.referenceId}`}
                            value={inq.status}
                            onChange={(e) =>
                              void handleUpdateInquiryStatus(
                                inq.referenceId,
                                e.target.value as InquiryStatus
                              )
                            }
                            className="px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-label-sm text-deep-navy focus:border-light-primary focus:outline-none"
                          >
                            {INQUIRY_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end gap-1.5">
                            {waNum.length >= 10 && (
                              <a
                                href={`https://wa.me/${waNum}?text=${waReplyText}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-success hover:underline font-medium"
                              >
                                Reply WhatsApp
                              </a>
                            )}
                            <a
                              href={`mailto:${encodeURIComponent(inq.email)}?subject=${mailSubject}`}
                              className="text-light-primary hover:underline font-medium"
                            >
                              Email Customer
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleDeleteInquiry(inq.referenceId)}
                              className="text-light-error hover:underline font-medium"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Step-by-step Manual Upload Guide */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-lg bg-light-primary-container text-light-on-primary-container border border-light-outline-variant font-body text-body-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-deep-navy">Step 1 · Open Your Template</span>
              <span>
                Use your 22-column Excel sheet (
                <span className="font-mono font-semibold">TRACK ID</span>,{' '}
                <span className="font-mono font-semibold">Status</span>,{' '}
                <span className="font-mono font-semibold">Remark</span>, Custody, etc.).
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-deep-navy">Step 2 · Keep Full TRACK IDs</span>
              <span>
                Upload <span className="font-mono font-semibold">.xlsx</span> directly (or format{' '}
                <span className="font-mono font-semibold">TRACK ID</span> as Text before saving{' '}
                <span className="font-mono font-semibold">.csv</span>) so Excel does not shorten
                14-digit AWBs to <span className="font-mono">1.03965E+13</span>.
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-deep-navy">Step 3 · Preview &amp; Publish</span>
              <span>
                Select your file below, review the parsed rows, and click{' '}
                <strong>Publish to Live Tracking</strong>.
              </span>
            </div>
          </div>

          {/* Option A: Excel / CSV Bulk Upload Box */}
          <div className="p-5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-headline text-title-md text-deep-navy">
                  Option A · Upload Excel (.xlsx) or CSV File Manually
                </h4>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Required header: <span className="font-mono text-deep-navy">TRACK ID</span>.
                  Multi-AWB cells like <span className="font-mono">10396510048672 // 10396510048683</span>{' '}
                  support searching either ID.
                </p>
              </div>

              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-body text-label-md font-semibold hover:bg-deep-navy cursor-pointer transition-colors whitespace-nowrap shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  upload_file
                </span>
                <span>Select Excel (.xlsx) / CSV File</span>
                <input
                  type="file"
                  accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
              </label>
            </div>

            {csvErrors.length > 0 && (
              <div
                role="alert"
                className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm"
              >
                {csvErrors.map((err) => (
                  <p key={err}>{err}</p>
                ))}
              </div>
            )}

            {scientificCount > 0 && (
              <div
                role="status"
                className="p-3 rounded-md bg-warning-container text-on-warning-container font-body text-body-sm"
              >
                Notice: {scientificCount} rows contain Excel scientific notation in{' '}
                <span className="font-mono font-semibold">TRACK ID</span> (e.g.{' '}
                <span className="font-mono">1.03965E+13</span>), which causes distinct
                consignments to share the same shortened ID. Uploading your original{' '}
                <span className="font-mono font-semibold">.xlsx</span> workbook or formatting the{' '}
                <span className="font-mono">TRACK ID</span> column as Text preserves all full
                digits.
              </div>
            )}

            {uploadStatusMsg && (
              <div
                role="status"
                className="p-3 rounded-md bg-success-container text-on-success-container font-body text-body-sm font-medium"
              >
                {uploadStatusMsg}
              </div>
            )}

            {stagedRecords.length > 0 && (
              <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-body text-body-sm font-semibold text-deep-navy">
                    Ready to publish from <span className="font-mono">{csvFileName}</span>:{' '}
                    <span className="font-mono tabular-nums">{stagedRecords.length}</span> valid
                    rows
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStagedRecords([]);
                        setCsvFileName(null);
                        setScientificCount(0);
                      }}
                      className="px-3 py-1.5 rounded-md border border-light-outline-variant font-body text-label-sm text-deep-navy hover:bg-light-background"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={handlePublishStaged}
                      disabled={uploadBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-golden-yellow text-on-golden-yellow font-body text-label-md font-semibold hover:brightness-95 transition-all whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        publish
                      </span>
                      <span>{uploadBusy ? 'Publishing…' : 'Publish to Live Tracking'}</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-md border border-light-outline-variant">
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead>
                      <tr className="bg-light-background text-deep-navy font-body text-label-sm">
                        <th className="py-2 px-3">TRACK ID</th>
                        <th className="py-2 px-3">Partner / Service</th>
                        <th className="py-2 px-3">From → To</th>
                        <th className="py-2 px-3">Material / Parcels</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Expected Delivery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {stagedRecords.slice(0, 8).map((row, idx) => (
                        <tr key={`${row.awb}-${idx}`}>
                          <td className="py-2 px-3 font-mono tabular-nums font-medium">
                            {row.awb}
                          </td>
                          <td className="py-2 px-3">
                            {row.courierPartner} · {row.serviceMode}
                          </td>
                          <td className="py-2 px-3">{row.route}</td>
                          <td className="py-2 px-3">
                            {row.material.slice(0, 42)}
                            {row.material.length > 42 ? '…' : ''} ({row.boxes})
                          </td>
                          <td className="py-2 px-3 font-medium">{row.currentStatus}</td>
                          <td className="py-2 px-3 font-mono tabular-nums">{row.eta}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Option B: Quick Single-Shipment Form (22-column fields) */}
          <form
            onSubmit={handleSingleSave}
            className="p-5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-4"
          >
            <div>
              <h4 className="font-headline text-title-md text-deep-navy">
                Option B · Quick Single-Shipment Entry / Update
              </h4>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Update an individual shipment row using the exact MANAD template fields.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">TRACK ID *</span>
                <input
                  type="text"
                  value={formAwb}
                  onChange={(e) => setFormAwb(e.target.value)}
                  placeholder="e.g. CRN0110202601"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">Status *</span>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                  className="px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:border-light-primary focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Channel Partner / Carrier
                </span>
                <input
                  type="text"
                  value={formPartner}
                  onChange={(e) => setFormPartner(e.target.value)}
                  placeholder="MANAD LG / Delhivery / Xpressbees"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">Service Type</span>
                <input
                  type="text"
                  value={formServiceMode}
                  onChange={(e) => setFormServiceMode(e.target.value)}
                  placeholder="Express / Same Day Delivery / By AIR"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Parcel Picked up Date
                </span>
                <input
                  type="text"
                  value={formPickupDate}
                  onChange={(e) => setFormPickupDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Expected Delivery Date
                </span>
                <input
                  type="text"
                  value={formEta}
                  onChange={(e) => setFormEta(e.target.value)}
                  placeholder="e.g. 05 Oct 2026"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">ZONE</span>
                <select
                  value={formZone}
                  onChange={(e) => setFormZone(e.target.value)}
                  className="px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:border-light-primary focus:outline-none"
                >
                  {ZONE_OPTIONS.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Location (ODA / Standard)
                </span>
                <select
                  value={formOda}
                  onChange={(e) => setFormOda(e.target.value)}
                  className="px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:border-light-primary focus:outline-none"
                >
                  <option value="Standard">Standard</option>
                  <option value="ODA">ODA</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">From Contact Name</span>
                <input
                  type="text"
                  value={formFromContact}
                  onChange={(e) => setFormFromContact(e.target.value)}
                  placeholder="Sender name"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">From City *</span>
                <input
                  type="text"
                  value={formFromCity}
                  onChange={(e) => setFormFromCity(e.target.value)}
                  placeholder="Mumbai"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">From Pincode</span>
                <input
                  type="text"
                  value={formFromPin}
                  onChange={(e) => setFormFromPin(e.target.value)}
                  placeholder="400078"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">From Phone</span>
                <input
                  type="text"
                  value={formFromPhone}
                  onChange={(e) => setFormFromPhone(e.target.value)}
                  placeholder="Sender contact number"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">To Contact Name</span>
                <input
                  type="text"
                  value={formToContact}
                  onChange={(e) => setFormToContact(e.target.value)}
                  placeholder="Consignee name"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">To City *</span>
                <input
                  type="text"
                  value={formToCity}
                  onChange={(e) => setFormToCity(e.target.value)}
                  placeholder="e.g. Mumbai / Thane / Kanpur"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">To Pincode</span>
                <input
                  type="text"
                  value={formToPin}
                  onChange={(e) => setFormToPin(e.target.value)}
                  placeholder="400018"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">To Phone</span>
                <input
                  type="text"
                  value={formToPhone}
                  onChange={(e) => setFormToPhone(e.target.value)}
                  placeholder="Consignee phone"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-body text-label-sm text-deep-navy">From Address</span>
                <input
                  type="text"
                  value={formFromAddress}
                  onChange={(e) => setFormFromAddress(e.target.value)}
                  placeholder="Origin pickup address"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-body text-label-sm text-deep-navy">To Address</span>
                <input
                  type="text"
                  value={formToAddress}
                  onChange={(e) => setFormToAddress(e.target.value)}
                  placeholder="Destination delivery address"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">Material</span>
                <input
                  type="text"
                  value={formMaterial}
                  onChange={(e) => setFormMaterial(e.target.value)}
                  placeholder="e.g. Document / DVR / Monitor"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">Number of Parcel</span>
                <input
                  type="text"
                  value={formParcels}
                  onChange={(e) => setFormParcels(e.target.value)}
                  placeholder="1"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-mono text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Remark (Scan / Location)
                </span>
                <input
                  type="text"
                  value={formRemark}
                  onChange={(e) => setFormRemark(e.target.value)}
                  placeholder="e.g. 01 Oct - Mumbai - Delivered"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-deep-navy">
                  Custody Confirmed By
                </span>
                <input
                  type="text"
                  value={formCustody}
                  onChange={(e) => setFormCustody(e.target.value)}
                  placeholder="Name & number at delivery"
                  className="px-3 py-2 rounded-md border border-light-outline-variant font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {singleFormMsg ? (
                <span className="font-body text-body-sm text-success font-medium">
                  {singleFormMsg}
                </span>
              ) : (
                <span className="font-body text-body-sm text-supporting-grey">
                  Saved records go live immediately for exact Tracking ID lookup above.
                </span>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-body text-label-md font-semibold hover:bg-deep-navy transition-colors whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  save
                </span>
                <span>Save Tracking Record</span>
              </button>
            </div>
          </form>

          {/* Active records directory */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="font-headline text-title-md text-deep-navy">
                Active Tracking Records ({records.length})
              </h4>
              <input
                type="text"
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value)}
                placeholder="Filter by TRACK ID, city, consignee, partner…"
                className="sm:w-80 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm focus:border-light-primary focus:outline-none"
              />
            </div>

            <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
              <table className="w-full text-left border-collapse text-body-sm">
                <thead>
                  <tr className="bg-deep-navy text-pure-white font-body text-label-sm">
                    <th className="py-2.5 px-3">TRACK ID</th>
                    <th className="py-2.5 px-3">Carrier / Service</th>
                    <th className="py-2.5 px-3">From → To (Zone)</th>
                    <th className="py-2.5 px-3">Material / Parcels</th>
                    <th className="py-2.5 px-3">Status / EDD</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {loadingList ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-supporting-grey">
                        Loading shipments…
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-supporting-grey">
                        No matching tracking records found.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((item) => (
                      <tr key={item.awb} className="hover:bg-light-background">
                        <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-deep-navy">
                          {item.awb}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-deep-navy">{item.courierPartner}</div>
                          <div className="text-supporting-grey">{item.serviceMode}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-deep-navy">{item.route}</div>
                          <div className="text-supporting-grey">
                            {item.zone} · {item.odaLocation}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div
                            className="text-deep-navy max-w-xs truncate"
                            title={item.material}
                          >
                            {item.material}
                          </div>
                          <div className="text-supporting-grey font-mono tabular-nums">
                            {item.boxes} Parcel{item.boxes === '1' ? '' : 's'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-deep-navy">{item.currentStatus}</div>
                          <div className="text-supporting-grey font-mono tabular-nums">
                            {item.eta}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onPreviewAwb(item.awb)}
                            className="text-light-primary hover:underline font-medium mr-3"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadIntoForm(item)}
                            className="text-deep-navy hover:underline font-medium mr-3"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAwb(item)}
                            className="text-light-error hover:underline font-medium"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
