// Awqat configuration.
window.AWQAT_CONFIG = {
  // Cloudflare worker (news, videos, AI scan, payment check)
  WORKER_URL: "https://awqat.abdvllhalimii.workers.dev",
  // Turn on once ANTHROPIC_API_KEY is set on the worker
  AI_ENABLED: false,
  // iCloud link to the shortcut named Awqat. With it, people add the shortcut in one tap.
  // Without it, the app shows how to make the shortcut once.
  SHORTCUT_LINK: "",
  // Plans
  FREE_SNAPS_PER_DAY: 3,
  LIFETIME_PRICE_NGN: 2000,
  // Paystack PUBLIC key (pk_live_... or pk_test_...). Leave empty until you have Paystack.
  // The SECRET key never goes here: set PAYSTACK_SECRET_KEY on the Cloudflare worker.
  PAYSTACK_PUBLIC_KEY: ""
};
