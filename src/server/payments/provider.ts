import "server-only";

/**
 * Payment provider abstraction. Subscription payments become "paid" ONLY when:
 *   - a platform owner records a verified manual payment (bank transfer), or
 *   - a provider webhook is verified (signature + amount + currency + invoice match).
 * Nothing in the client can mark a payment as successful.
 */
export type CheckoutRequest = {
  invoiceId: string;
  invoiceNumber: string;
  amountMinor: number;
  currency: string;
  description: string;
  callbackUrl: string;
};

export type VerifiedPayment = {
  providerReference: string;
  invoiceId: string;
  amountMinor: number;
  currency: string;
  status: "paid" | "failed";
};

export interface PaymentProvider {
  readonly id: "manual" | "moyasar" | "tap";
  readonly isConfigured: boolean;
  /** Create a hosted checkout session; returns a redirect URL. */
  createCheckout(req: CheckoutRequest): Promise<{ redirectUrl: string; providerReference: string }>;
  /** Verify a webhook/callback against the provider (signature + server-side fetch). */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedPayment>;
}

export class ProviderNotConfiguredError extends Error {
  constructor(id: string) {
    super(`Payment provider "${id}" is not configured`);
  }
}
