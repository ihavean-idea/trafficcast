# Google sign-in

The public forecast and CSV tools work without an account. Sign in with Google to bookmark Wikipedia titles. Selecting a bookmark runs a fresh Wikimedia query.

Firebase Authentication handles Google identity and keeps the session in the current browser tab. Signing out hides the bookmarks. Article names remain in local storage under the Firebase user ID. They do not sync between devices. Local bookmarks are a convenience for the browser user and should not contain confidential data. Use Remove article or clear site data to erase them.

## Running a fork

1. Register a web app in your own Firebase project. Enable Google in Authentication and select a support email.
2. Add your production hostname under Authentication → Settings → Authorized domains. Add localhost only for development.
3. Replace the public web configuration in dist/account.js. Never put a service account or OAuth client secret in browser code.
4. Serve dist over HTTPS. Check guest forecasting, sign-in, saving a title, opening it, removing it and signing out.

No database, Cloud Functions, analytics or paid services are required. The Firebase SDK is loaded separately so a provider outage leaves guest forecasting available.

## Same-tab Google redirect

Production uses signInWithRedirect and consumes getRedirectResult before subscribing to auth state changes. Vercel transparently proxies /__/auth/ to Firebase so the helper shares the application's origin. Google Cloud must allow https://trafficcast-ml.vercel.app/__/auth/handler on the Firebase-created web OAuth client. Preserve the original Firebase callback. Deploy vercel.json from the repository root alongside dist.

For another hostname, update the production host check in dist/account.js, the Firebase destination in vercel.json, the OAuth redirect URI and Firebase authorized domains together. Sign-in navigates away, so the app warns before leaving an imported CSV. Only the current Wikipedia title is kept for automatic retrieval on return.
