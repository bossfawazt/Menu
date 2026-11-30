/** Shared select for orders with items (used by orders board + KDS, client and server). */
export const ORDER_SELECT =
  "id, order_number, status, payment_status, payment_method, order_type, table_label, branch_id, branch_name, customer_name, customer_phone, notes, total_minor, created_at, accepted_at, preparing_at, ready_at, order_items(id, name_ar, name_en, quantity, notes, line_total_minor, order_item_modifiers(option_name_ar, option_name_en))";

export type OrderRow = {
  id: string; order_number: number; status: "new" | "accepted" | "preparing" | "ready" | "completed" | "rejected" | "cancelled";
  payment_status: "unpaid" | "paid" | "refunded"; payment_method: string; order_type: "dine_in" | "pickup";
  table_label: string | null; branch_id: string; branch_name: string | null; customer_name: string | null; customer_phone: string | null;
  notes: string | null; total_minor: number; created_at: string; accepted_at: string | null; preparing_at: string | null; ready_at: string | null;
  order_items: { id: string; name_ar: string; name_en: string | null; quantity: number; notes: string | null; line_total_minor: number;
    order_item_modifiers: { option_name_ar: string; option_name_en: string | null }[] }[];
};
