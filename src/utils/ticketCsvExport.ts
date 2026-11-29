import type { SupportTicket, TicketReply } from '../types';

/**
 * Escapes a single CSV cell per RFC 4180 while neutralizing spreadsheet formula injection
 * (cells starting with =, +, -, @, tab, or carriage return).
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function formatRepliesThreadForCsv(replies?: TicketReply[]): string {
  if (!Array.isArray(replies) || replies.length === 0) return '';
  return replies
    .map((rep, idx) => {
      const kind = rep.isInternalNote
        ? 'Internal Note'
        : rep.isAiAssisted
          ? 'Official Answer (AI-Assisted)'
          : 'Official Answer';
      const role = rep.authorRole === 'admin' ? 'Admin' : rep.authorDesignation || 'Authorized Staff';
      const ts = rep.createdAt || '';
      const links =
        Array.isArray(rep.resources) && rep.resources.length > 0
          ? ` | Resources: ${rep.resources.map((r) => `${r.title} (${r.url})`).join('; ')}`
          : '';
      const dispatch = rep.notificationDispatch
        ? ` | Dispatch: Email=${rep.notificationDispatch.emailSent ? `Sent(${rep.notificationDispatch.emailProvider})` : 'NotSent'}, Push=${rep.notificationDispatch.pushDispatched ? 'Sent' : 'Skipped'}`
        : '';
      return `#${idx + 1} [${ts}] ${rep.authorName} (${role} · ${kind}): ${rep.message}${links}${dispatch}`;
    })
    .join('\n---\n');
}

export const TICKET_CSV_HEADERS = [
  'Ticket Number',
  'Ticket ID',
  'Status',
  'Category',
  'Priority',
  'AI Category',
  'AI Urgency Score',
  'AI Workflow Queue',
  'AI Reasoning',
  'AI Suggested Next Action',
  'Related Exam',
  'Source',
  'Requester Name',
  'Requester Email',
  'Requester Mobile',
  'Assigned To',
  'Subject',
  'Description',
  'Resolution Summary',
  'Latest Official Answer',
  'Official Resource Links',
  'Total Replies',
  'Attachments Count',
  'Payment Verification Status',
  'Selected / Assigned Plan',
  'Responses & Notes Thread',
  'Last Notification Status',
  'Created At',
  'Updated At',
  'Resolved At',
];

export function buildSupportTicketsCsv(tickets: SupportTicket[]): string {
  const headerLine = TICKET_CSV_HEADERS.map(sanitizeCsvCell).join(',');

  const rows = tickets.map((t) => {
    const resourceLinks = Array.isArray(t.officialResources)
      ? t.officialResources.map((r) => `${r.title}: ${r.url}`).join(' | ')
      : '';
    const assignedTo = t.assignedToName
      ? `${t.assignedToName}${t.assignedToEmail ? ` (${t.assignedToEmail})` : ''}`
      : 'Unassigned';
    const lastNotify = t.lastNotificationStatus
      ? `Email: ${t.lastNotificationStatus.emailSent ? `Sent (${t.lastNotificationStatus.emailProvider})` : t.lastNotificationStatus.emailNote || 'Pending'} | Push: ${t.lastNotificationStatus.pushDispatched ? 'Sent' : 'Skipped'} (${t.lastNotificationStatus.statusFrom} -> ${t.lastNotificationStatus.statusTo})`
      : '';

    const attachmentSummary = Array.isArray(t.attachments) ? t.attachments.length : 0;
    const paymentStatusLabel = t.paymentVerification?.status || '';
    const planLabel = t.paymentVerification
      ? `${t.paymentVerification.assignedPlanTitle || t.paymentVerification.selectedPlanTitle || t.paymentVerification.selectedPlanId}${
          t.paymentVerification.transactionRef ? ` (Ref: ${t.paymentVerification.transactionRef})` : ''
        }`
      : '';

    const cells = [
      t.ticketNumber,
      t.id,
      t.status,
      t.category,
      t.priority,
      t.aiClassification?.categoryLabel || '',
      t.aiClassification?.urgencyScore ?? '',
      t.aiClassification?.workflowQueue || '',
      t.aiClassification?.reasoning || '',
      t.aiClassification?.suggestedNextAction || '',
      t.relatedExam || '',
      t.source,
      t.requesterName,
      t.requesterEmail,
      t.requesterMobile || '',
      assignedTo,
      t.subject,
      t.description,
      t.resolutionSummary || '',
      t.officialAnswer || '',
      resourceLinks,
      Array.isArray(t.replies) ? t.replies.length : 0,
      attachmentSummary,
      paymentStatusLabel,
      planLabel,
      formatRepliesThreadForCsv(t.replies),
      lastNotify,
      t.createdAt,
      t.updatedAt,
      t.resolvedAt || '',
    ];

    return cells.map(sanitizeCsvCell).join(',');
  });

  // Prepend UTF-8 BOM so Hindi / Devanagari text opens cleanly in Microsoft Excel
  return `\uFEFF${[headerLine, ...rows].join('\r\n')}`;
}

export function downloadSupportTicketsCsv(
  tickets: SupportTicket[],
  filenamePrefix = 'tet-master-support-tickets'
): { filename: string; rowCount: number } {
  const csvContent = buildSupportTicketsCsv(tickets);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const filename = `${filenamePrefix}-${stamp}.csv`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return { filename, rowCount: tickets.length };
}
