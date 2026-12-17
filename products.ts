export type ProductCode = 'hosted_monthly' | 'hosted_annual' | 'hosted_lifetime' | 'source_code' | 'complete_bundle';

export interface Plan {
  code: ProductCode;
  name: string;
  priceUsd: number;
  priceLabel: string;
  cadence: string;
  blurb: string;
  /** Checkout link from VITE_GUMROAD_URL_*; undefined when not configured or not https. */
  purchaseUrl: string | undefined;
}

function checkoutUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && /^https:\/\//i.test(trimmed) ? trimmed : undefined;
}

const env = import.meta.env;

export const PLANS: Plan[] = [
  { code: 'hosted_monthly', name: 'Hosted Monthly', priceUsd: 6.99, priceLabel: '$6.99', cadence: 'per month', blurb: 'Full hosted access, billed monthly. Cancel any time.', purchaseUrl: checkoutUrl(env.VITE_GUMROAD_URL_HOSTED_MONTHLY) },
  { code: 'hosted_annual', name: 'Hosted Annual', priceUsd: 39.99, priceLabel: '$39.99', cadence: 'per year', blurb: 'Full hosted access, billed yearly.', purchaseUrl: checkoutUrl(env.VITE_GUMROAD_URL_HOSTED_ANNUAL) },
  { code: 'hosted_lifetime', name: 'Hosted Lifetime', priceUsd: 79, priceLabel: '$79', cadence: 'one-time', blurb: 'Full hosted access with a single payment.', purchaseUrl: checkoutUrl(env.VITE_GUMROAD_URL_HOSTED_LIFETIME) },
  { code: 'source_code', name: 'Source Code', priceUsd: 49, priceLabel: '$49', cadence: 'one-time', blurb: 'The project source, delivered by Gumroad. Does not include hosted access.', purchaseUrl: checkoutUrl(env.VITE_GUMROAD_URL_SOURCE_CODE) },
  { code: 'complete_bundle', name: 'Complete Bundle', priceUsd: 99, priceLabel: '$99', cadence: 'one-time', blurb: 'Hosted lifetime access plus the source code.', purchaseUrl: checkoutUrl(env.VITE_GUMROAD_URL_COMPLETE_BUNDLE) },
];
