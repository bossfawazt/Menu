import type { BadgeVariant } from "@/components/ui/badge";

export type OrderStatus = "new" | "accepted" | "preparing" | "ready" | "completed" | "rejected" | "cancelled";

export const statusVariant: Record<OrderStatus, BadgeVariant> = {
  new: "info",
  accepted: "default",
  preparing: "warning",
  ready: "solid",
  completed: "neutral",
  rejected: "danger",
  cancelled: "danger",
};

/** Allowed next statuses (mirrors update_order_status in SQL; the DB is the authority). */
export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  new: ["accepted", "preparing", "rejected", "cancelled"],
  accepted: ["preparing", "ready", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  completed: [],
  rejected: [],
  cancelled: [],
};

export const activeStatuses: OrderStatus[] = ["new", "accepted", "preparing", "ready"];
