import type { CartLine, PublicGroup, PublicProduct } from "./types";

/** Display-only price helpers (the database computes the authoritative total). */
export function unitPrice(product: PublicProduct, groups: Record<string, PublicGroup>, optionIds: string[]) {
  const base = product.sale_price_minor ?? product.price_minor;
  let mods = 0;
  for (const gid of product.modifier_group_ids) {
    for (const o of groups[gid]?.options ?? []) if (optionIds.includes(o.id)) mods += o.price_minor;
  }
  return base + mods;
}

export function validateSelection(product: PublicProduct, groups: Record<string, PublicGroup>, optionIds: string[]) {
  const missing: string[] = [];
  for (const gid of product.modifier_group_ids) {
    const g = groups[gid];
    if (!g) continue;
    const n = g.options.filter((o) => optionIds.includes(o.id)).length;
    if (n < g.min_select || n > g.max_select) missing.push(gid);
  }
  return missing;
}

export function cartTotals(lines: CartLine[], taxBps: number, inclusive: boolean) {
  const subtotal = lines.reduce((s, l) => s + l.unit_minor * l.quantity, 0);
  const tax = inclusive ? Math.round((subtotal * taxBps) / (10000 + taxBps)) : Math.round((subtotal * taxBps) / 10000);
  return { subtotal, tax, total: inclusive ? subtotal : subtotal + tax, count: lines.reduce((s, l) => s + l.quantity, 0) };
}

export function lineKey(productId: string, optionIds: string[], notes: string) {
  return `${productId}|${[...optionIds].sort().join(",")}|${notes.trim()}`;
}
