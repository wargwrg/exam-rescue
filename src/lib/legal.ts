// Details shown on the legal pages (terms, privacy, refunds).
// Change them here, or set the VITE_ variables in Vercel, and redeploy.
const env = import.meta.env;

export const LEGAL = {
  /** The person or business selling Clutch Up!. */
  sellerName: env.VITE_LEGAL_NAME || "Julian Borg",
  /** "sole trader" or a company description. */
  sellerType: env.VITE_LEGAL_TYPE || "a sole trader",
  country: env.VITE_LEGAL_COUNTRY || "Malta",
  /** Where students write for support, refunds and data requests. */
  email: env.VITE_SUPPORT_EMAIL || "support@clutchup.org",
  /** Days after buying in which a student can ask for a full refund. */
  refundDays: Number(env.VITE_REFUND_DAYS) || 14,
  updated: "29 November 2026",
};
