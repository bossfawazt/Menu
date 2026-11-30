"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ORDER_SELECT, type OrderRow } from "./queries";

/**
 * Live order list for one organization:
 *  - initial fetch + full resync on reconnect / tab focus / every 60s (handles dropped connections)
 *  - Realtime postgres_changes (RLS-filtered server side) for instant updates
 */
export function useLiveOrders({ orgId, statuses, branchId, onNew }: {
  orgId: string; statuses: string[]; branchId?: string | null; onNew?: (o: OrderRow) => void;
}) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const known = useRef(new Set<string>());
  const initialized = useRef(false);
  const onNewRef = useRef(onNew);
  useEffect(() => { onNewRef.current = onNew; }, [onNew]);
  const statusKey = statuses.join(",");

  const resync = useCallback(async () => {
    const supabase = createClient();
    let q = supabase.from("orders").select(ORDER_SELECT).eq("org_id", orgId).in("status", statusKey.split(",") as OrderRow["status"][])
      .order("created_at", { ascending: true }).limit(200);
    if (branchId) q = q.eq("branch_id", branchId);
    const { data, error } = await q;
    if (error) return;
    const rows = (data ?? []) as unknown as OrderRow[];
    if (initialized.current) {
      for (const r of rows) if (!known.current.has(r.id) && r.status === "new") onNewRef.current?.(r);
    }
    for (const r of rows) known.current.add(r.id);
    initialized.current = true;
    setOrders(rows);
    setLastSync(new Date());
    setLoading(false);
  }, [orgId, statusKey, branchId]);

  useEffect(() => {
    const supabase = createClient();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void resync();
    const channel = supabase
      .channel(`orders-live-${orgId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `org_id=eq.${orgId}` }, () => void resync())
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void resync();
      });
    const onFocus = () => void resync();
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    const interval = setInterval(() => void resync(), 60_000);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      clearInterval(interval);
    };
  }, [orgId, resync]);

  return { orders, setOrders, connected, lastSync, loading, resync };
}
