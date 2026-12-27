import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  loadBuiltInTemplateShipments,
  lookupLocalTracking,
} from '../data/localStore';
import {
  createSeedShipments,
  normalizeAwb,
  ShipmentTrackingEntry,
} from '../data/trackingUtils';
import { lookupLivePortalShipment } from '../lib/portalTracking';
import { lookupPublicShipmentInSupabase } from '../lib/supabase';
import { DispatchUploadPortal } from './DispatchUploadPortal';

const SEED_LIST = createSeedShipments();
const SEED_MAP: Record<string, ShipmentTrackingEntry> = Object.fromEntries(
  SEED_LIST.flatMap((item) => {
    const keys = [normalizeAwb(item.awb), ...(item.aliases || [])];
    return keys.map((k) => [k, item] as const);
  })
);

const QUICK_TEST_IDS = [
  { id: 'CRN0110202601', label: 'CRN0110202601 (Same-Day)' },
  { id: 'D90305099858', label: 'D90305099858 (Express)' },
  { id: '10396510048672', label: '10396510048672 (Multi-AWB)' },
  { id: 'CRN0110202602', label: 'CRN0110202602 (RTO)' },
];

export function TrackingSection() {
  const [awbInput, setAwbInput] = useState('CRN0110202601');
  const [activeRecord, setActiveRecord] = useState<ShipmentTrackingEntry | null>(
    SEED_MAP['CRN0110202601'] ?? null
  );
  const [notFoundMessage, setNotFoundMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [portalOpen, setPortalOpen] = useState(false);

  const lookupShipment = useCallback(async (rawAwb: string) => {
    const clean = normalizeAwb(rawAwb);
    if (!clean) {
      setValidationError('Please enter a specific Tracking ID / AWB to view shipment status.');
      return;
    }

    setValidationError(null);
    setNotFoundMessage(null);
    setSearching(true);

    try {
      const portalMatch = await lookupLivePortalShipment(clean);
      if (portalMatch) {
        setActiveRecord(portalMatch);
        return;
      }

      const supabaseMatch = await lookupPublicShipmentInSupabase(clean);
      if (supabaseMatch) {
        setActiveRecord({ ...supabaseMatch, source: 'manual' });
        return;
      }

      const localMatch = lookupLocalTracking(clean);
      if (localMatch) {
        setActiveRecord({ ...localMatch, source: 'manual' });
        return;
      }

      const templateRecords = await loadBuiltInTemplateShipments();
      const fromTemplate = templateRecords.find(
        (item) =>
          normalizeAwb(item.awb) === clean ||
          (item.aliases || []).some((a) => normalizeAwb(a) === clean)
      );
      if (fromTemplate) {
        setActiveRecord({ ...fromTemplate, source: 'manual' });
        return;
      }

      const fallback = SEED_MAP[clean];
      if (fallback) {
        setActiveRecord({ ...fallback, source: 'manual' });
      } else {
        setActiveRecord(null);
        setNotFoundMessage(
          `No shipment found for "${clean}". Verify your Tracking ID or contact +91 93215 29749.`
        );
      }
    } catch {
      const localMatch = lookupLocalTracking(clean);
      if (localMatch) {
        setActiveRecord({ ...localMatch, source: 'manual' });
        return;
      }
      const templateRecords = await loadBuiltInTemplateShipments();
      const fromTemplate = templateRecords.find(
        (item) =>
          normalizeAwb(item.awb) === clean ||
          (item.aliases || []).some((a) => normalizeAwb(a) === clean)
      );
      const fallback = fromTemplate || SEED_MAP[clean];
      if (fallback) {
        setActiveRecord({ ...fallback, source: 'manual' });
      } else {
        setActiveRecord(null);
        setNotFoundMessage(
          `Unable to verify "${clean}" right now. Contact dispatch support at +91 93215 29749.`
        );
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    void lookupShipment('CRN0110202601');
  }, [lookupShipment]);

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupShipment(awbInput);
  };

  const handleSampleSelect = (sampleCode: string) => {
    setAwbInput(sampleCode);
    void lookupShipment(sampleCode);
  };

  const handlePreviewFromPortal = (awb: string) => {
    setAwbInput(awb);
    void lookupShipment(awb);
    const el = document.getElementById('tracking-input');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const statusBadgeClasses =
    activeRecord?.statusTone === 'success'
      ? 'bg-success-container text-on-success-container'
      : activeRecord?.statusTone === 'warning'
        ? 'bg-warning-container text-on-warning-container'
        : 'bg-light-primary-container text-light-on-primary-container';

  const isPortalRecord = activeRecord?.source === 'portal';
  const showFromDetails = !isPortalRecord || Boolean(activeRecord?.hasFromDetails);
  const showToDetails = !isPortalRecord || Boolean(activeRecord?.hasToDetails);
  const showAddressGrid = showFromDetails || showToDetails;
  const showPortalExtraRow =
    isPortalRecord && Boolean(activeRecord?.material || activeRecord?.custodyConfirmedBy);

  return (
    <section id="track-shipment" className="scroll-mt-24 py-12 lg:py-16 bg-light-background">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant shadow-lg p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-headline-md text-deep-navy">Track Your Shipment</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Enter your specific Tracking ID / AWB to view live carrier status, delivery date, material details, and custody confirmation.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPortalOpen((prev) => !prev)}
              aria-expanded={portalOpen}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-light-outline-variant bg-light-background text-deep-navy font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors duration-150 self-start md:self-auto shrink-0 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                upload_file
              </span>
              <span>{portalOpen ? 'Hide Staff Portal' : 'Staff Portal (Tracking & Inquiries)'}</span>
            </button>
          </div>

          <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3" noValidate>
            <div className="relative flex-1 flex items-center">
              <span
                className="material-symbols-outlined absolute left-3.5 text-light-primary text-title-lg pointer-events-none"
                aria-hidden="true"
              >
                qr_code_scanner
              </span>
              <input
                id="tracking-input"
                type="text"
                value={awbInput}
                onChange={(e) => {
                  setAwbInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Enter your TRACK ID / AWB (e.g. SF47203788460 or CRN0110202601)"
                aria-label="Tracking ID or AWB"
                className="w-full pl-11 pr-4 py-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 shrink-0 whitespace-nowrap"
            >
              <span className="font-body text-label-lg">
                {searching ? 'Checking…' : 'Track Now'}
              </span>
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                search
              </span>
            </button>
          </form>

          {validationError && (
            <div
              role="alert"
              className="px-4 py-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                error
              </span>
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-body text-body-sm text-light-on-surface-variant">Sample TRACK IDs:</span>
            {QUICK_TEST_IDS.map((sample) => {
              const isSelected =
                activeRecord?.awb === sample.id || activeRecord?.aliases?.includes(sample.id);
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSampleSelect(sample.id)}
                  className={`px-3 py-1 rounded-md border font-mono text-label-sm transition-colors duration-150 whitespace-nowrap ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-background text-deep-navy border-light-outline-variant hover:border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>

          {notFoundMessage && (
            <div
              role="status"
              className="p-6 rounded-lg border border-light-outline-variant bg-light-background flex items-start gap-3"
            >
              <span className="material-symbols-outlined text-warning text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                search_off
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-headline text-title-md text-deep-navy">Tracking ID Not Found</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {notFoundMessage}
                </p>
              </div>
            </div>
          )}

          {activeRecord && (
            <div className="rounded-lg border border-light-outline-variant bg-light-background p-5 flex flex-col gap-5">
              {/* Top Consignment Banner */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-light-outline-variant">
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-label-sm text-light-on-surface-variant">
                    <span className="font-semibold text-deep-navy">{activeRecord.courierPartner}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.serviceMode}</span>
                    {activeRecord.boxes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {activeRecord.boxes} Parcel{activeRecord.boxes === '1' ? '' : 's'}
                        </span>
                      </>
                    )}
                    {activeRecord.zone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Zone: {activeRecord.zone}</span>
                      </>
                    )}
                    {activeRecord.odaLocation && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeRecord.odaLocation}</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-title-lg text-deep-navy tabular-nums">
                      {activeRecord.awb}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-body text-label-sm font-semibold ${statusBadgeClasses}`}
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        {activeRecord.statusIcon}
                      </span>
                      <span>{activeRecord.currentStatus}</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:items-center gap-6">
                  <div>
                    <p className="font-body text-label-sm text-light-on-surface-variant">Route</p>
                    <p className="font-body text-label-md text-deep-navy">{activeRecord.route}</p>
                  </div>
                  <div>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      Picked Up Date
                    </p>
                    <p className="font-body text-label-md text-deep-navy tabular-nums">
                      {activeRecord.parcelPickedUpDate || activeRecord.bookingDate}
                    </p>
                  </div>
                  <div>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      Expected Delivery
                    </p>
                    <p className="font-body text-label-md text-deep-navy tabular-nums">
                      {activeRecord.eta}
                    </p>
                  </div>
                </div>
              </div>

              {isPortalRecord && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                  <div className="inline-flex items-center gap-2 font-body text-label-sm font-medium text-deep-navy">
                    <span
                      className="material-symbols-outlined text-title-md text-light-primary"
                      aria-hidden="true"
                    >
                      sync
                    </span>
                    <span>Live Carrier Tracking • Synced via MANAD Portal</span>
                  </div>
                  {(activeRecord.material || activeRecord.boxes) && (
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {[
                        activeRecord.material,
                        activeRecord.boxes
                          ? `${activeRecord.boxes} Parcel${activeRecord.boxes === '1' ? '' : 's'}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </div>
              )}

              {/* Consignor / Consignee / Material / Custody Details */}
              {(!isPortalRecord || showAddressGrid || showPortalExtraRow) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-light-surface-container-lowest p-4 rounded-md border border-light-outline-variant">
                  {showFromDetails && (
                    <div className="flex flex-col gap-1">
                      <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                        From (Pickup Details)
                      </span>
                      <p className="font-body text-label-md text-deep-navy">
                        {activeRecord.fromContactName || activeRecord.origin}
                        {activeRecord.fromCity &&
                        activeRecord.fromContactName &&
                        activeRecord.origin
                          ? ` · ${activeRecord.origin}`
                          : ''}
                      </p>
                      {activeRecord.fromAddress && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {activeRecord.fromAddress}
                        </p>
                      )}
                    </div>
                  )}

                  {showToDetails && (
                    <div className="flex flex-col gap-1">
                      <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                        To (Delivery Details)
                      </span>
                      <p className="font-body text-label-md text-deep-navy">
                        {activeRecord.toContactName || activeRecord.destination}
                        {activeRecord.toCity &&
                        activeRecord.toContactName &&
                        activeRecord.destination
                          ? ` · ${activeRecord.destination}`
                          : ''}
                      </p>
                      {activeRecord.toAddress && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {activeRecord.toAddress}
                        </p>
                      )}
                    </div>
                  )}

                  {!isPortalRecord ? (
                    <>
                      <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant">
                        <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                          Material / Contents
                        </span>
                        <p className="font-body text-body-sm text-deep-navy font-medium">
                          {activeRecord.material || 'Parcel'} ({activeRecord.boxes || '1'} Parcel
                          {activeRecord.boxes === '1' ? '' : 's'})
                        </p>
                      </div>

                      <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant">
                        <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                          Custody Confirmation at Delivery
                        </span>
                        <p className="font-body text-body-sm text-deep-navy font-medium">
                          {activeRecord.custodyConfirmedBy || 'Pending final custody sign-off'}
                        </p>
                      </div>
                    </>
                  ) : (
                    showPortalExtraRow && (
                      <>
                        {activeRecord.material && (
                          <div
                            className={`flex flex-col gap-1 ${showAddressGrid ? 'pt-2 border-t border-light-outline-variant' : ''}`}
                          >
                            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                              Material / Contents
                            </span>
                            <p className="font-body text-body-sm text-deep-navy font-medium">
                              {activeRecord.material}
                              {activeRecord.boxes
                                ? ` (${activeRecord.boxes} Parcel${activeRecord.boxes === '1' ? '' : 's'})`
                                : ''}
                            </p>
                          </div>
                        )}
                        {activeRecord.custodyConfirmedBy && (
                          <div
                            className={`flex flex-col gap-1 ${showAddressGrid ? 'pt-2 border-t border-light-outline-variant' : ''}`}
                          >
                            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                              Custody Confirmation at Delivery
                            </span>
                            <p className="font-body text-body-sm text-deep-navy font-medium">
                              {activeRecord.custodyConfirmedBy}
                            </p>
                          </div>
                        )}
                      </>
                    )
                  )}
                </div>
              )}

              {/* 4-Stage Tracking Milestones */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeRecord.milestones.map((milestone) => {
                  const isCurrent = milestone.state === 'current';
                  const isUpcoming = milestone.state === 'upcoming';
                  const cardClass = isCurrent
                    ? 'bg-light-surface-container-lowest border-light-primary'
                    : isUpcoming
                      ? 'bg-light-surface-container-low border-light-outline-variant'
                      : 'bg-light-surface-container-lowest border-light-outline-variant';
                  const stateLabelColor =
                    milestone.state === 'completed'
                      ? 'text-success'
                      : isCurrent
                        ? 'text-light-primary'
                        : 'text-light-on-surface-variant';
                  const titleColor = isUpcoming ? 'text-light-on-surface-variant' : 'text-deep-navy';

                  return (
                    <div
                      key={`${activeRecord.awb}-${milestone.title}`}
                      className={`p-3.5 rounded-md border flex flex-col gap-1 ${cardClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-body text-label-sm ${stateLabelColor}`}>
                          {milestone.stateLabel}
                        </span>
                        <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                          {milestone.timestamp}
                        </span>
                      </div>
                      <p className={`font-headline text-title-md ${titleColor}`}>{milestone.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {milestone.location}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Latest Remark & Update Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-light-on-surface-variant">
                <span>
                  {activeRecord.remarks
                    ? `Latest Remark: ${activeRecord.remarks}`
                    : 'For POD or pickup assistance, call +91 93215 29749.'}
                </span>
                <span className="font-mono tabular-nums">
                  Last Scan / Update: {activeRecord.lastUpdated}
                </span>
              </div>
            </div>
          )}

          {portalOpen && <DispatchUploadPortal onPreviewAwb={handlePreviewFromPortal} />}
        </div>
      </div>
    </section>
  );
}
