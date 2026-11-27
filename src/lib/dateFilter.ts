import type { GuiaRecord } from "./types";
import { referenceDate } from "./report";

export type DateFilterMode = "all" | "day" | "month" | "range";

export interface DateFilterValue {
  mode: DateFilterMode;
  date?: string; // YYYY-MM-DD, para mode "day"
  month?: string; // YYYY-MM, para mode "month"
  from?: string; // YYYY-MM-DD, para mode "range"
  to?: string; // YYYY-MM-DD, para mode "range"
}

export const ALL_DATE_FILTER: DateFilterValue = { mode: "all" };

export function dateFilterToSearchParams(filter: DateFilterValue): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.mode === "day" && filter.date) {
    params.set("mode", "day");
    params.set("date", filter.date);
  } else if (filter.mode === "month" && filter.month) {
    params.set("mode", "month");
    params.set("month", filter.month);
  } else if (filter.mode === "range" && (filter.from || filter.to)) {
    params.set("mode", "range");
    if (filter.from) params.set("from", filter.from);
    if (filter.to) params.set("to", filter.to);
  }
  return params;
}

export function parseDateFilterFromSearchParams(params: URLSearchParams): DateFilterValue {
  const mode = params.get("mode");
  if (mode === "day" && params.get("date")) {
    return { mode: "day", date: params.get("date")! };
  }
  if (mode === "month" && params.get("month")) {
    return { mode: "month", month: params.get("month")! };
  }
  if (mode === "range" && (params.get("from") || params.get("to"))) {
    return { mode: "range", from: params.get("from") ?? undefined, to: params.get("to") ?? undefined };
  }
  return ALL_DATE_FILTER;
}

export function matchesDateFilter(
  record: Pick<GuiaRecord, "fecha" | "fechaCreacion">,
  filter: DateFilterValue
): boolean {
  if (filter.mode === "all") return true;
  const raw = referenceDate(record);
  if (!raw) return false;
  const day = raw.slice(0, 10);

  if (filter.mode === "day") return !!filter.date && day === filter.date;
  if (filter.mode === "month") return !!filter.month && day.slice(0, 7) === filter.month;
  if (filter.mode === "range") {
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
    return true;
  }
  return true;
}

export function filterRecordsByDate<T extends Pick<GuiaRecord, "fecha" | "fechaCreacion">>(
  records: T[],
  filter: DateFilterValue
): T[] {
  if (filter.mode === "all") return records;
  return records.filter((r) => matchesDateFilter(r, filter));
}
