import { EVENT_QUOTE_STATUS_LABELS, isEventQuoteStatus } from "@/lib/admin/event-quotes-display";

/** One status chip for event quotes; colours are in src/styles.css under .craft-admin. */
export function EventQuoteStatusChip({ status }: { status: string }) {
  return (
    <span className="status-chip" data-status={status}>
      {isEventQuoteStatus(status) ? EVENT_QUOTE_STATUS_LABELS[status] : status}
    </span>
  );
}
