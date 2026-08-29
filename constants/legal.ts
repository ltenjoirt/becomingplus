// Live website legal pages. Opened in the device browser via Linking.openURL.
//
// Becoming+ has its own pages under /becoming, hosted inside the existing
// usplus.app site rather than on a domain of its own. The Us+ root pages
// (/privacy, /terms, /delete-account) still exist and still belong to Us+ —
// this app must never point at them, because the two products collect
// different data and describe different deletion routes. A test holds that.
//
// Verified live before this switch: each route is a client-rendered React page
// that returns its own <h1> and content — "Becoming+ Privacy Policy",
// "Becoming+ Terms of Service", "Delete Your Becoming+ Account".
export const LEGAL_URLS = {
  privacy:       "https://usplus.app/becoming/privacy",
  terms:         "https://usplus.app/becoming/terms",
  deleteAccount: "https://usplus.app/becoming/delete-account",
} as const;
