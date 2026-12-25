# Google sign-in

The public forecast and CSV tools work without an account. Sign in with Google to bookmark Wikipedia titles. Selecting a bookmark runs a fresh Wikimedia query.

Firebase Authentication handles Google identity and keeps the session in the current browser tab. Signing out hides the bookmarks. Article names remain in local storage under the Firebase user ID. They do not sync between devices. Local bookmarks are a convenience for the browser user and should not contain confidential data. Use Remove article or clear site data to erase them.

## Running a fork

1. Register a web app in your own Firebase project. Enable Google in Authentication and select a support email.
2. Add your production hostname under Authentication → Settings → Authorized domains. Add localhost only for development.
3. Replace the public web configuration in dist/account.js. Never put a service account or OAuth client secret in browser code.
4. Serve dist over HTTPS. Check guest forecasting, sign-in, saving a title, opening it, removing it and signing out.

No database, Cloud Functions, analytics or paid services are required. The Firebase SDK is loaded separately so a provider outage leaves guest forecasting available.
