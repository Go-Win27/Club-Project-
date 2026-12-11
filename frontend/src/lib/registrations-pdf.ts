import { jsPDF } from "jspdf";
import type { Club, FormField, Registration } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

const PRIMARY: [number, number, number] = [61, 79, 178];
const INK: [number, number, number] = [24, 28, 48];
const MUTED: [number, number, number] = [100, 108, 130];
const LINE: [number, number, number] = [220, 224, 236];
const MARGIN = 18;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 14;
const BODY_TOP = 48;

type PdfContext = {
  clubName: string;
  clubCollege?: string | null;
  eventTitle: string;
  logoDataUrl?: string | null;
  brandIconDataUrl?: string | null;
  formFields?: FormField[];
};

function answerLabel(key: string, fields?: FormField[]) {
  const match = fields?.find((f) => String(f.id) === String(key));
  return match?.label ?? key;
}

function formatAnswer(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export function registrationAnswerEntries(
  reg: Registration,
  formFields?: FormField[],
): { label: string; value: string }[] {
  const answers = reg.custom_answers;
  if (!answers || typeof answers !== "object") return [];
  return Object.entries(answers).map(([key, value]) => ({
    label: answerLabel(key, formFields),
    value: formatAnswer(value),
  }));
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Inline SC mark as PNG data URL for PDF embedding. */
async function brandIconDataUrl(): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const r = 24;
  ctx.fillStyle = "#3d4fb2";
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(128, 0, 128, 128, r);
  ctx.arcTo(128, 128, 0, 128, r);
  ctx.arcTo(0, 128, 0, 0, r);
  ctx.arcTo(0, 0, 128, 0, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 58px Helvetica, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SC", 64, 68);
  return canvas.toDataURL("image/png");
}

export async function buildRegistrationsPdfContext(opts: {
  club: Club;
  eventTitle: string;
  formFields?: FormField[];
}): Promise<PdfContext> {
  const [logoDataUrl, brand] = await Promise.all([
    opts.club.logo_url ? loadImageAsDataUrl(opts.club.logo_url) : Promise.resolve(null),
    brandIconDataUrl(),
  ]);
  return {
    clubName: opts.club.name,
    clubCollege: opts.club.college_name,
    eventTitle: opts.eventTitle,
    logoDataUrl,
    brandIconDataUrl: brand || null,
    formFields: opts.formFields,
  };
}

function drawLetterhead(doc: jsPDF, ctx: PdfContext, subtitle: string) {
  if (ctx.logoDataUrl) {
    try {
      doc.addImage(ctx.logoDataUrl, "PNG", MARGIN, 12, 14, 14);
    } catch {
      // Ignore corrupt/unsupported club logos.
    }
  } else {
    doc.setFillColor(...PRIMARY);
    doc.roundedRect(MARGIN, 12, 14, 14, 2.5, 2.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    const initials = ctx.clubName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
    doc.text(initials || "CL", MARGIN + 7, 21, { align: "center" });
  }

  const textX = MARGIN + 18;
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(ctx.clubName, textX, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const collegeLine = ctx.clubCollege ? `${ctx.clubCollege}  ·  ` : "";
  doc.text(`${collegeLine}${subtitle}`, textX, 24);

  doc.setDrawColor(...PRIMARY);
  doc.setLineWidth(0.6);
  doc.line(MARGIN, 32, PAGE_W - MARGIN, 32);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(MARGIN, 33.2, PAGE_W - MARGIN, 33.2);
}

function drawFooter(doc: jsPDF, ctx: PdfContext, page: number, total: number) {
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, FOOTER_Y - 5, PAGE_W - MARGIN, FOOTER_Y - 5);

  if (ctx.brandIconDataUrl) {
    try {
      doc.addImage(ctx.brandIconDataUrl, "PNG", MARGIN, FOOTER_Y - 3.2, 5.5, 5.5);
    } catch {
      // ignore
    }
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Powered by SkillCrunch Campus", MARGIN + 7.5, FOOTER_Y);
  doc.text(`Page ${page} of ${total}`, PAGE_W - MARGIN, FOOTER_Y, { align: "right" });
}

function ensureSpace(doc: jsPDF, y: number, needed: number, ctx: PdfContext, subtitle: string) {
  if (y + needed <= FOOTER_Y - 10) return y;
  doc.addPage();
  drawLetterhead(doc, ctx, subtitle);
  return BODY_TOP;
}

function sectionTitle(doc: jsPDF, title: string, y: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PRIMARY);
  doc.text(title.toUpperCase(), MARGIN, y);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y + 1.8, PAGE_W - MARGIN, y + 1.8);
  return y + 8;
}

function detailRow(doc: jsPDF, label: string, value: string, y: number, ctx: PdfContext, subtitle: string) {
  y = ensureSpace(doc, y, 8, ctx, subtitle);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(label, MARGIN, y);
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  const lines = doc.splitTextToSize(value || "—", CONTENT_W - 48);
  doc.text(lines, MARGIN + 48, y);
  return y + Math.max(6, lines.length * 4.5);
}

export async function downloadRegistrationsListPdf(
  rows: Registration[],
  ctx: PdfContext,
  opts?: { filterLabel?: string },
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const subtitle = `Event registrations · ${ctx.eventTitle}`;
  drawLetterhead(doc, ctx, subtitle);

  let y = BODY_TOP - 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...INK);
  doc.text("Registrations Report", MARGIN, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const meta = [
    `Event: ${ctx.eventTitle}`,
    `Generated: ${new Date().toLocaleString()}`,
    `Total: ${rows.length}`,
    opts?.filterLabel ? `Filter: ${opts.filterLabel}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");
  doc.text(meta, MARGIN, y);
  y += 8;

  const col = {
    name: MARGIN,
    email: MARGIN + 42,
    status: MARGIN + 98,
    ticket: MARGIN + 122,
    checkin: MARGIN + 152,
  };

  const drawTableHeader = () => {
    doc.setFillColor(245, 246, 251);
    doc.rect(MARGIN, y - 4, CONTENT_W, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Name", col.name, y);
    doc.text("Email", col.email, y);
    doc.text("Status", col.status, y);
    doc.text("Ticket", col.ticket, y);
    doc.text("Check-in", col.checkin, y);
    y += 7;
  };

  drawTableHeader();

  rows.forEach((row, index) => {
    y = ensureSpace(doc, y, 12, ctx, subtitle);
    if (y === BODY_TOP) drawTableHeader();

    if (index % 2 === 1) {
      doc.setFillColor(250, 251, 255);
      doc.rect(MARGIN, y - 3.5, CONTENT_W, 9, "F");
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(doc.splitTextToSize(row.name || "—", 40)[0], col.name, y);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(row.email || "—", 52)[0], col.email, y);

    doc.setTextColor(...INK);
    doc.text((row.status || "—").replaceAll("_", " "), col.status, y);
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.text(row.ticket_code || "—", col.ticket, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(row.checked_in_at ? formatDateTime(row.checked_in_at) : "—", col.checkin, y);
    y += 9;
  });

  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    drawFooter(doc, ctx, page, total);
  }

  const slug = ctx.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
  doc.save(`registrations-${slug}.pdf`);
}

export async function downloadRegistrationDetailPdf(reg: Registration, ctx: PdfContext) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const subtitle = `Registration details · ${ctx.eventTitle}`;
  drawLetterhead(doc, ctx, subtitle);

  let y = BODY_TOP - 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...INK);
  doc.text(reg.name || "Registration", MARGIN, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(reg.email || "", MARGIN, y);
  y += 10;

  y = sectionTitle(doc, "Participant", y);
  y = detailRow(doc, "Full name", reg.name, y, ctx, subtitle);
  y = detailRow(doc, "Email", reg.email, y, ctx, subtitle);
  y = detailRow(doc, "Phone", reg.phone || "—", y, ctx, subtitle);
  y = detailRow(doc, "College", reg.college || "—", y, ctx, subtitle);
  y += 3;

  y = sectionTitle(doc, "Registration", y);
  y = detailRow(doc, "Status", (reg.status || "—").replaceAll("_", " "), y, ctx, subtitle);
  y = detailRow(doc, "Payment", (reg.payment_status || "—").replaceAll("_", " "), y, ctx, subtitle);
  y = detailRow(doc, "Ticket code", reg.ticket_code || "—", y, ctx, subtitle);
  y = detailRow(doc, "Ticket type", reg.ticket_type?.name || "—", y, ctx, subtitle);
  y = detailRow(doc, "Registered", reg.created_at ? formatDateTime(reg.created_at) : "—", y, ctx, subtitle);
  y = detailRow(
    doc,
    "Check-in",
    reg.checked_in_at ? formatDateTime(reg.checked_in_at) : "Not checked in",
    y,
    ctx,
    subtitle,
  );
  y = detailRow(
    doc,
    "Membership",
    reg.requested_club_membership ? "Requested to join club" : "Not requested",
    y,
    ctx,
    subtitle,
  );
  if (reg.ticket_url) y = detailRow(doc, "Ticket URL", reg.ticket_url, y, ctx, subtitle);
  y += 3;

  const answers = registrationAnswerEntries(reg, ctx.formFields);
  if (answers.length > 0) {
    y = sectionTitle(doc, "Form answers", y);
    for (const row of answers) {
      y = detailRow(doc, row.label, row.value, y, ctx, subtitle);
    }
    y += 3;
  }

  if (reg.certificate) {
    y = sectionTitle(doc, "Certificate", y);
    y = detailRow(doc, "Serial", reg.certificate.serial, y, ctx, subtitle);
    y = detailRow(doc, "Verify code", reg.certificate.verify_code, y, ctx, subtitle);
    if (reg.certificate.issued_at) {
      y = detailRow(doc, "Issued", formatDateTime(reg.certificate.issued_at), y, ctx, subtitle);
    }
  }

  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    drawFooter(doc, ctx, page, total);
  }

  const safeName = (reg.name || "registration").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`registration-${safeName}-${reg.ticket_code || reg.id}.pdf`);
}
