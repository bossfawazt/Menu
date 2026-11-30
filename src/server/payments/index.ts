import "server-only";
import { ProviderNotConfiguredError, type PaymentProvider } from "./provider";

/** Manual (bank transfer) — confirmation happens in the Super Admin panel (admin_record_payment). */
const manual: PaymentProvider = {
  id: "manual",
  isConfigured: true,
  async createCheckout() {
    throw new ProviderNotConfiguredError("manual (use bank transfer instructions)");
  },
  async verifyWebhook() {
    throw new ProviderNotConfiguredError("manual");
  },
};

/**
 * Moyasar / Tap adapters are intentionally NOT implemented with fake responses.
 * To integrate: implement createCheckout (hosted payment page), verifyWebhook
 * (HMAC/secret token check + re-fetch the payment from the provider API), then call a
 * SECURITY DEFINER SQL function that records the payment for the matching invoice.
 */
function unconfigured(id: "moyasar" | "tap"): PaymentProvider {
  return {
    id,
    isConfigured: false,
    async createCheckout() { throw new ProviderNotConfiguredError(id); },
    async verifyWebhook() { throw new ProviderNotConfiguredError(id); },
  };
}

export function getPaymentProvider(): PaymentProvider {
  switch (process.env.PAYMENT_PROVIDER) {
    case "moyasar": return unconfigured("moyasar");
    case "tap": return unconfigured("tap");
    default: return manual;
  }
}
