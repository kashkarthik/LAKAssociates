import type { MaintenanceCategory, MaintenanceStatus, QuoteStatus } from "@/lib/supabase/types";

export const MAINTENANCE_CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  hvac: "HVAC / Heating & Cooling",
  appliance: "Appliance",
  pest_control: "Pest Control",
  snow_ice_removal: "Snow / Ice Removal",
  landscaping: "Landscaping / Lawn Care",
  locks_security: "Locks / Security",
  general_handyman: "General Handyman",
  other: "Other",
};

export const MAINTENANCE_CATEGORIES = Object.keys(
  MAINTENANCE_CATEGORY_LABELS,
) as MaintenanceCategory[];

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  assigned: "Assigned",
  quote_pending: "Quote pending",
  confirmed: "Confirmed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const MAINTENANCE_STATUSES = Object.keys(
  MAINTENANCE_STATUS_LABELS,
) as MaintenanceStatus[];

export const MAINTENANCE_STATUS_BADGE_VARIANT: Record<
  MaintenanceStatus,
  "warning" | "secondary" | "success" | "destructive"
> = {
  submitted: "warning",
  under_review: "warning",
  assigned: "secondary",
  quote_pending: "warning",
  confirmed: "secondary",
  in_progress: "secondary",
  completed: "success",
  cancelled: "destructive",
};

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  pending: "Awaiting response",
  countered: "Countered",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const QUOTE_STATUS_BADGE_VARIANT: Record<
  QuoteStatus,
  "warning" | "secondary" | "success" | "destructive"
> = {
  pending: "warning",
  countered: "warning",
  accepted: "success",
  rejected: "destructive",
  withdrawn: "destructive",
};
