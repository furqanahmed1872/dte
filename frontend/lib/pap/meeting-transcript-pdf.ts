import { formatMeetingDateTime, formatTranscriptTimestamp } from "@/lib/pap/meeting-status";
import type { Meeting } from "@/lib/pap/types/meetings.types";

const FONTS_STYLESHEET =
  "https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600&family=Noto+Nastaliq+Urdu:wght@400;600&display=swap";

const FONT_STACK =
  "'Noto Sans', 'Noto Sans Devanagari', 'Noto Nastaliq Urdu', system-ui, sans-serif";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function meetingPdfFilename(meeting: Meeting): string {
  const datePart = meeting.startTime
    ? new Date(meeting.startTime).toISOString().slice(0, 10)
    : "undated";
  return `transcript-${slugify(meeting.inviteeName) || "meeting"}-${datePart}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildTranscriptBodyHtml(meeting: Meeting): string {
  const sentences = meeting.transcript?.sentences ?? [];
  const generatedAt = new Date().toLocaleString();
  const meetingDate = formatMeetingDateTime(meeting.startTime, meeting.inviteeTimezone);
  const fetchedAt = meeting.transcript?.fetchedAt
    ? formatMeetingDateTime(meeting.transcript.fetchedAt)
    : null;

  const guests = meeting.guests ?? [];
  const guestsBlock = guests.length
    ? `
      <section class="section">
        <h3 class="section-title">Guests</h3>
        <div class="guest-list">
          ${guests
            .map((guest) => {
              const label = guest.name
                ? `${escapeHtml(guest.name)} · ${escapeHtml(guest.email)}`
                : escapeHtml(guest.email);
              return `<div class="guest-item" dir="auto">${label}</div>`;
            })
            .join("")}
        </div>
      </section>`
    : "";

  const summaryBlock = meeting.transcript?.summary
    ? `
      <section class="section">
        <h3 class="section-title">Summary</h3>
        <div class="summary-box">
          <p dir="auto" class="body-text">${escapeHtml(meeting.transcript.summary)}</p>
        </div>
      </section>`
    : "";

  const entries = sentences
    .map((sentence) => {
      const timestamp = formatTranscriptTimestamp(sentence.startTime);
      const speaker = escapeHtml(sentence.speakerName ?? "Speaker");
      const text = escapeHtml(sentence.text ?? "");
      const meta = timestamp
        ? `<span class="timestamp">${escapeHtml(timestamp)}</span><span class="speaker">${speaker}</span>`
        : `<span class="speaker">${speaker}</span>`;

      return `
        <article class="entry">
          <div class="entry-meta">${meta}</div>
          <p dir="auto" class="entry-text">${text}</p>
        </article>`;
    })
    .join("");

  return `
    <div class="transcript-pdf">
      <header class="header">
        <div class="brand">Peach State CPA · Public Authority Platform</div>
        <h1 class="doc-title">Meeting Transcript</h1>
        <h2 class="doc-subtitle" dir="auto">${escapeHtml(meeting.eventName ?? "Consultation")}</h2>
      </header>

      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">Invitee</div>
          <div class="meta-value" dir="auto">${escapeHtml(meeting.inviteeName)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Email</div>
          <div class="meta-value">${escapeHtml(meeting.inviteeEmail)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Meeting date</div>
          <div class="meta-value">${escapeHtml(meetingDate)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Timezone</div>
          <div class="meta-value">${escapeHtml(meeting.inviteeTimezone ?? "—")}</div>
        </div>
      </div>

      ${guestsBlock}

      ${summaryBlock}

      <section class="section">
        <h3 class="section-title">Transcript</h3>
        ${entries}
      </section>

      <footer class="footer">
        Generated ${escapeHtml(generatedAt)}${fetchedAt ? ` · Transcript captured ${escapeHtml(fetchedAt)}` : ""}
        <br />
        Confidential — for internal CPA review and record-keeping.
      </footer>
    </div>`;
}

const PRINT_STYLESHEET = `
  @page {
    size: A4;
    margin: 14mm 12mm;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    background: #ffffff;
    color: #1a1a1a;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    font-family: ${FONT_STACK};
    font-size: 11pt;
    line-height: 1.55;
  }
  .transcript-pdf { width: 100%; color: #1a1a1a; }
  .header {
    border-bottom: 2px solid #1e4d6b;
    padding-bottom: 14px;
    margin-bottom: 18px;
  }
  .brand {
    font-size: 8pt;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #1e4d6b;
    margin-bottom: 10px;
  }
  .doc-title {
    font-size: 20pt;
    font-weight: 700;
    color: #111111;
    margin-bottom: 4px;
    line-height: 1.2;
  }
  .doc-subtitle {
    font-size: 12pt;
    font-weight: 600;
    color: #333333;
    line-height: 1.35;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 16px;
    background: #f6f8fa;
    border: 1px solid #e2e6ea;
    border-radius: 6px;
    padding: 14px 16px;
    margin-bottom: 20px;
    break-inside: avoid;
  }
  .meta-item { min-width: 0; }
  .meta-label {
    font-size: 8pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #667085;
    margin-bottom: 3px;
  }
  .meta-value {
    font-size: 10pt;
    color: #1a1a1a;
    word-wrap: break-word;
    overflow-wrap: anywhere;
  }
  .section { margin-bottom: 18px; }
  .section-title {
    font-size: 10pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #1e4d6b;
    margin-bottom: 10px;
    padding-bottom: 4px;
    border-bottom: 1px solid #dde3e8;
  }
  .summary-box {
    background: #f9fafb;
    border-left: 3px solid #1e4d6b;
    padding: 12px 14px;
    border-radius: 0 4px 4px 0;
    break-inside: avoid;
  }
  .body-text { white-space: pre-wrap; word-wrap: break-word; overflow-wrap: anywhere; }
  .guest-list { display: flex; flex-direction: column; gap: 4px; break-inside: avoid; }
  .guest-item {
    font-size: 10pt;
    color: #1a1a1a;
    word-wrap: break-word;
    overflow-wrap: anywhere;
  }
  .entry {
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid #eef1f4;
    break-inside: avoid;
  }
  .entry:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
  .entry-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 6px;
  }
  .timestamp {
    font-family: ui-monospace, monospace;
    font-size: 8.5pt;
    color: #667085;
    background: #eef1f4;
    padding: 2px 6px;
    border-radius: 3px;
  }
  .speaker {
    font-size: 9.5pt;
    font-weight: 600;
    color: #1e4d6b;
  }
  .entry-text {
    font-size: 10.5pt;
    color: #222222;
    white-space: pre-wrap;
    word-wrap: break-word;
    overflow-wrap: anywhere;
    padding-left: 2px;
    unicode-bidi: plaintext;
  }
  .footer {
    margin-top: 22px;
    padding-top: 10px;
    border-top: 1px solid #dde3e8;
    font-size: 8pt;
    color: #667085;
    line-height: 1.5;
  }
`;

async function waitForFrameReady(iframe: HTMLIFrameElement, doc: Document): Promise<void> {
  await new Promise<void>((resolve) => {
    if (doc.readyState === "complete") {
      resolve();
      return;
    }
    iframe.addEventListener("load", () => resolve(), { once: true });
  });

  if (doc.fonts?.ready) {
    try {
      await doc.fonts.ready;
    } catch {
      // Font loading is best-effort; continue with system fallbacks.
    }
  }
}

/**
 * Renders the transcript in an isolated iframe and prints it through the
 * browser's native print engine (Save as PDF). This produces real, selectable
 * text with correct complex-script shaping (Devanagari/Urdu), correct RTL/bidi,
 * and reliable page breaks — none of which html2canvas rasterization supports.
 */
export async function downloadMeetingTranscriptPdf(meeting: Meeting): Promise<void> {
  const sentences = meeting.transcript?.sentences ?? [];
  if (sentences.length === 0) {
    throw new Error("No transcript available to download.");
  }

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "210mm";
  iframe.style.height = "297mm";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (!doc) {
    document.body.removeChild(iframe);
    throw new Error("Could not prepare the transcript for download.");
  }

  const cleanup = () => {
    if (iframe.parentNode) {
      document.body.removeChild(iframe);
    }
  };

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meetingPdfFilename(meeting))}</title>
  <link rel="stylesheet" href="${FONTS_STYLESHEET}" />
  <style>${PRINT_STYLESHEET}</style>
</head>
<body>
${buildTranscriptBodyHtml(meeting)}
</body>
</html>`);
  doc.close();

  try {
    await waitForFrameReady(iframe, doc);

    const win = iframe.contentWindow;
    if (!win) {
      throw new Error("Could not open the print dialog for this transcript.");
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };

      win.addEventListener("afterprint", finish, { once: true });
      // Fallback in case afterprint never fires (e.g. some browsers/PDF drivers).
      window.setTimeout(finish, 60_000);

      win.focus();
      win.print();
    });
  } finally {
    cleanup();
  }
}
