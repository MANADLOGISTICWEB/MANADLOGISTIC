import { jsPDF } from 'jspdf';
import {
  ComputedBoxSizeRow,
  QUOTATION_REF,
  TariffEstimateResult,
} from './tariffEngine';

export interface QuotePdfPayload {
  quoteRef?: string;
  customerName?: string;
  customerMobile?: string;
  customerEmail?: string;
  shipmentType?: string;
  pickupLabel: string;
  deliveryLabel: string;
  deadWeightKg: number;
  totalBoxes: number;
  sizeRows: ComputedBoxSizeRow[];
  totalVolumetricKg: number;
  chargeableWeightKg: number;
  chargeableBasisLabel: string;
  materialDetails?: string;
  notes?: string;
  estimate?: TariffEstimateResult | null;
}

function pdfSafe(raw: string): string {
  return String(raw || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/×/g, 'x')
    .replace(/→/g, '->')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatAmount(val: number): string {
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function downloadManadQuotePdf(payload: QuotePdfPayload): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const NAVY: [number, number, number] = [15, 44, 89];
  const BLUE: [number, number, number] = [29, 78, 216];
  const LIGHT_BG: [number, number, number] = [241, 245, 249];
  const TINT_BLUE: [number, number, number] = [226, 236, 252];
  const BORDER: [number, number, number] = [203, 213, 225];
  const TEXT_DARK: [number, number, number] = [15, 23, 42];
  const TEXT_MUTED: [number, number, number] = [71, 85, 105];

  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 14;
    }
  };

  // Top Company Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text('MANAD LOGISTIC SERVICES PRIVATE LIMITED', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(
    'Regd. Office: C/02, Sai Shraddha Complex, Behind Registration Office, Katrap, Badlapur, MH - 421503',
    margin,
    y
  );
  y += 4;
  doc.text(
    'GSTIN: 27AAOCM6575D1Z2 | CIN: U60200MH2021PTC361680 | Support: +91 93215 29749 / 91672 49945 | mangesh.tawari@manadexpress.in',
    margin,
    y
  );
  y += 4;

  // Title Banner
  doc.setFillColor(...NAVY);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('COURIER & CARGO RATE QUOTATION & VOLUMETRIC COST WORKING', pageWidth / 2, y + 5.4, {
    align: 'center',
  });
  y += 11;

  // Metadata Box
  const quoteRef = pdfSafe(
    payload.quoteRef || `MND-QTE-${Math.floor(100000 + Math.random() * 900000)}`
  );
  const quoteDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.rect(margin, y, contentWidth, 22, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(`Quote To: ${pdfSafe(payload.customerName || 'Valued Customer')}`, margin + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...TEXT_MUTED);
  const contactLine = [
    payload.customerMobile ? `Mob: ${pdfSafe(payload.customerMobile)}` : '',
    payload.customerEmail ? `Email: ${pdfSafe(payload.customerEmail)}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  doc.text(contactLine || 'Direct Commercial Rate Estimate', margin + 3, y + 10.5);
  doc.text(
    `Service: ${pdfSafe(payload.estimate?.serviceTitle || payload.shipmentType || 'Courier / Cargo')}`,
    margin + 3,
    y + 16
  );

  const rightX = margin + contentWidth * 0.56;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  doc.text(`Quote Ref.: ${quoteRef}`, rightX, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...TEXT_DARK);
  doc.text(`Quote Date: ${quoteDate}`, rightX, y + 10.5);
  doc.text(`Parent Tariff Ref.: ${QUOTATION_REF}`, rightX, y + 16);
  y += 26;

  // Section 1: Route & Weight Summary
  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('1. CONSIGNMENT, ROUTE & WEIGHT SUMMARY', margin, y);
  y += 2.5;

  const halfW = contentWidth / 2;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.rect(margin, y, halfW, 7, 'FD');
  doc.rect(margin + halfW, y, halfW, 7, 'FD');
  doc.setFontSize(8.5);
  doc.setTextColor(...NAVY);
  doc.text('ORIGIN (PICKUP)', margin + 3, y + 4.8);
  doc.text('DESTINATION (DELIVERY)', margin + halfW + 3, y + 4.8);
  y += 7;

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, halfW, 13, 'FD');
  doc.rect(margin + halfW, y, halfW, 13, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(pdfSafe(payload.pickupLabel), margin + 3, y + 5);
  doc.text(pdfSafe(payload.deliveryLabel), margin + halfW + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...TEXT_MUTED);
  const originMeta = payload.estimate
    ? `Zone: ${payload.estimate.origin.zone} | ${payload.estimate.origin.classification} Pincode`
    : 'Origin Location';
  const destMeta = payload.estimate
    ? `Zone: ${payload.estimate.destination.zone} | ${payload.estimate.destination.classification} Pincode`
    : 'Destination Location';
  doc.text(pdfSafe(originMeta), margin + 3, y + 10);
  doc.text(pdfSafe(destMeta), margin + halfW + 3, y + 10);
  y += 16;

  doc.setFillColor(...TINT_BLUE);
  doc.setDrawColor(...BORDER);
  doc.rect(margin, y, contentWidth, 9, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...NAVY);
  const summaryLine = `Boxes: ${payload.totalBoxes} | Dead Wt: ${payload.deadWeightKg.toFixed(
    2
  )} Kg | Volumetric Wt: ${payload.totalVolumetricKg.toFixed(
    2
  )} Kg | Chargeable Wt: ${payload.chargeableWeightKg.toFixed(2)} Kg (${pdfSafe(
    payload.chargeableBasisLabel
  )})`;
  doc.text(summaryLine, margin + 3, y + 5.7);
  y += 12;

  let sectionNum = 2;

  // Standalone Section: Material Specification / Details (Separate from Box Sizes)
  if (payload.materialDetails && payload.materialDetails.trim()) {
    const matLines = doc.splitTextToSize(pdfSafe(payload.materialDetails), contentWidth - 6);
    const matH = Math.max(9, matLines.length * 4.2 + 4);
    ensureSpace(matH + 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(`${sectionNum}. MATERIAL SPECIFICATION / DETAILS`, margin, y);
    y += 2.5;
    doc.setFillColor(254, 249, 195);
    doc.setDrawColor(234, 179, 8);
    doc.rect(margin, y, contentWidth, matH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...TEXT_DARK);
    doc.text(matLines, margin + 3, y + 5.2);
    y += matH + 5;
    sectionNum += 1;
  }

  // Section: Box Size & Volumetric Breakdown (Up to 10 Rows)
  if (payload.sizeRows.length > 0) {
    ensureSpace(22 + payload.sizeRows.length * 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(
      `${sectionNum}. BOX SIZE & VOLUMETRIC WEIGHT BREAKDOWN (L x B x H / 4500)`,
      margin,
      y
    );
    sectionNum += 1;
    y += 2.5;

    const colW = [10, 58, 16, 44, 26, 28]; // sum = 182 = contentWidth
    const headers = [
      '#',
      'Box Size / Type',
      'Boxes',
      'Dimensions (cm)',
      'Vol/Box (Kg)',
      'Total Vol (Kg)',
    ];

    doc.setFillColor(...NAVY);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);

    let cx = margin;
    headers.forEach((h, i) => {
      const alignRight = i >= 2 && i !== 3;
      if (alignRight) {
        doc.text(h, cx + colW[i] - 2, y + 4.8, { align: 'right' });
      } else {
        doc.text(h, cx + 2, y + 4.8);
      }
      cx += colW[i];
    });
    y += 7;

    payload.sizeRows.slice(0, 10).forEach((row, idx) => {
      ensureSpace(7);
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.setDrawColor(...BORDER);
      doc.rect(margin, y, contentWidth, 6.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_DARK);

      const dimsStr =
        row.lengthCm > 0 && row.breadthCm > 0 && row.heightCm > 0
          ? `${row.lengthCm} x ${row.breadthCm} x ${row.heightCm} cm`
          : 'Not entered';

      let rx = margin;
      doc.text(String(idx + 1), rx + 2, y + 4.5);
      rx += colW[0];
      doc.text(pdfSafe(row.label || `Box Size ${idx + 1}`).slice(0, 32), rx + 2, y + 4.5);
      rx += colW[1];
      doc.text(String(row.boxes), rx + colW[2] - 2, y + 4.5, { align: 'right' });
      rx += colW[2];
      doc.text(dimsStr, rx + 2, y + 4.5);
      rx += colW[3];
      doc.text(row.perBoxVolumetricKg.toFixed(2), rx + colW[4] - 2, y + 4.5, { align: 'right' });
      rx += colW[4];
      doc.setFont('helvetica', 'bold');
      doc.text(row.rowVolumetricKg.toFixed(2), rx + colW[5] - 2, y + 4.5, { align: 'right' });
      y += 6.5;
    });

    // Volumetric Total Row
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.rect(margin, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text('Total Boxes & Computed Volumetric Weight', margin + 2, y + 4.8);
    doc.text(String(payload.totalBoxes), margin + colW[0] + colW[1] + colW[2] - 2, y + 4.8, {
      align: 'right',
    });
    doc.text(`${payload.totalVolumetricKg.toFixed(2)} Kg`, margin + contentWidth - 2, y + 4.8, {
      align: 'right',
    });
    y += 11;
  }

  // Section 3: Cost Working Table
  if (payload.estimate) {
    const est = payload.estimate;
    const taxRowCount = est.gstType === 'IGST' ? 1 : 2;
    ensureSpace(26 + (est.lineItems.length + taxRowCount + 2) * 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text('3. FREIGHT & VOLUMETRIC COST WORKING (INR)', margin, y);
    y += 2.5;

    const cW = [10, 56, 86, 30]; // sum = 182
    doc.setFillColor(...NAVY);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('#', margin + 2, y + 4.8);
    doc.text('Charge Description', margin + cW[0] + 2, y + 4.8);
    doc.text('Rate / Calculation Basis', margin + cW[0] + cW[1] + 2, y + 4.8);
    doc.text('Amount (Rs.)', margin + contentWidth - 2, y + 4.8, { align: 'right' });
    y += 7;

    est.lineItems.forEach((item, idx) => {
      ensureSpace(8);
      const basisWrapped = doc.splitTextToSize(pdfSafe(item.basis), cW[2] - 4);
      const labelWrapped = doc.splitTextToSize(pdfSafe(item.label), cW[1] - 4);
      const lines = Math.max(basisWrapped.length, labelWrapped.length);
      const rowH = Math.max(6.8, lines * 4.2 + 2.6);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...BORDER);
      doc.rect(margin, y, contentWidth, rowH, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_DARK);
      doc.text(String(idx + 1), margin + 2, y + 4.5);
      doc.setFont('helvetica', 'bold');
      doc.text(labelWrapped, margin + cW[0] + 2, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...TEXT_MUTED);
      doc.text(basisWrapped, margin + cW[0] + cW[1] + 2, y + 4.5);
      doc.setTextColor(...TEXT_DARK);
      doc.setFont('helvetica', 'bold');
      doc.text(formatAmount(item.amount), margin + contentWidth - 2, y + 4.5, { align: 'right' });
      y += rowH;
    });

    // Sub-Total
    ensureSpace(7);
    doc.setFillColor(...LIGHT_BG);
    doc.rect(margin, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_DARK);
    doc.text('Sub-Total (Taxable Freight Value)', margin + cW[0] + 2, y + 4.8);
    doc.text(formatAmount(est.subTotal), margin + contentWidth - 2, y + 4.8, { align: 'right' });
    y += 7;

    // GST Rows
    const drawTaxRow = (idxNum: number, desc: string, basis: string, amt: number) => {
      ensureSpace(7);
      doc.setFillColor(255, 255, 255);
      doc.rect(margin, y, contentWidth, 7, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_DARK);
      doc.text(String(idxNum), margin + 2, y + 4.8);
      doc.text(pdfSafe(desc), margin + cW[0] + 2, y + 4.8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(pdfSafe(basis), margin + cW[0] + cW[1] + 2, y + 4.8);
      doc.setTextColor(...TEXT_DARK);
      doc.text(formatAmount(amt), margin + contentWidth - 2, y + 4.8, { align: 'right' });
      y += 7;
    };

    if (est.gstType === 'IGST') {
      drawTaxRow(
        est.lineItems.length + 1,
        `IGST @ 18% (${est.origin.stateCode} -> ${est.destination.stateCode})`,
        `18% on Rs. ${formatAmount(est.subTotal)}`,
        est.igstAmount
      );
    } else {
      drawTaxRow(
        est.lineItems.length + 1,
        `CGST @ 9% (Intra-State: ${est.origin.stateCode})`,
        `9% on Rs. ${formatAmount(est.subTotal)}`,
        est.cgstAmount
      );
      drawTaxRow(
        est.lineItems.length + 2,
        `SGST @ 9% (Intra-State: ${est.origin.stateCode})`,
        `9% on Rs. ${formatAmount(est.subTotal)}`,
        est.sgstAmount
      );
    }

    // Grand Total Banner Row
    ensureSpace(9);
    doc.setFillColor(...TINT_BLUE);
    doc.setDrawColor(...BLUE);
    doc.rect(margin, y, contentWidth, 8.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('TOTAL ESTIMATED LANDED COST (INCL. GST)', margin + 3, y + 5.6);
    doc.text(`Rs. ${formatAmount(est.totalLandedCost)}`, margin + contentWidth - 2, y + 5.6, {
      align: 'right',
    });
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_DARK);
    doc.text(
      `Estimated Transit Time (TAT / EDD): ${pdfSafe(est.tatLabel)} (${pdfSafe(est.eddWindowText)})`,
      margin,
      y
    );
    y += 6;
  } else {
    ensureSpace(16);
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.rect(margin, y, contentWidth, 12, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text(
      `Volumetric Chargeable Weight Computed: ${payload.chargeableWeightKg.toFixed(2)} Kg (${pdfSafe(
        payload.chargeableBasisLabel
      )})`,
      margin + 3,
      y + 5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      'Enter valid 6-digit Indian serviceable pincodes in the Rate Calculator for an itemized INR cost sheet.',
      margin + 3,
      y + 9.8
    );
    y += 16;
  }

  // Notes if provided
  if (payload.notes && payload.notes.trim()) {
    const noteLines = doc.splitTextToSize(`Customer / Consignment Note: ${pdfSafe(payload.notes)}`, contentWidth - 6);
    ensureSpace(noteLines.length * 4.2 + 8);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.rect(margin, y, contentWidth, noteLines.length * 4.2 + 4, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_DARK);
    doc.text(noteLines, margin + 3, y + 4.5);
    y += noteLines.length * 4.2 + 8;
  }

  // Key Terms & NEFT Bank Details Footer
  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...NAVY);
  doc.text('KEY TERMS, VOLUMETRIC RIDER & PAYMENT DETAILS', margin, y);
  y += 4.2;

  const terms = [
    '1. Volumetric Weight Rule: Actual dead weight or volumetric weight (L x B x H / 4500 in cm, or 7 Kg/ft3), whichever is higher, applies.',
    '2. Weight Variation Rider: Final billing reflects verified dead weight or volumetric dimensions upon pickup & hub measurement.',
    '3. FOV & E-Way Bill: FOV charges @ 0.3% apply for E-Way Bill processing on invoices > Rs. 49,999/-. Transit insurance optional @ 0.5% (Min. Rs. 75/-).',
    '4. Pickup Cutoff & Volume Rebate: Share booking details & photos by 12:00 PM for same-day pickup. 3% Cash Back applies >= Rs. 2,00,000/- monthly freight.',
    '5. NEFT Payment Details: KOTAK MAHINDRA BANK | A/c No.: 9945276242 | IFSC: KKBK0001349 | Branch: KATRAP NAKA, BADLAPUR.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...TEXT_MUTED);
  terms.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, contentWidth);
    ensureSpace(wrapped.length * 3.8 + 1);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 3.8 + 1.2;
  });

  const fileName = `MANAD_Quote_${quoteRef.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  doc.save(fileName);
  return fileName;
}
