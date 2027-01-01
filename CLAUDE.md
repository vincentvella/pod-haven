# Podpocket

See `README.md` for how to run it and where things are.

- **Bundle ids:** `com.vellapps.podpocket.dev` (development), `.preview`, and `com.vellapps.podpocket` (production), chosen by `APP_VARIANT` in `app.config.js`. The Expo project's slug is still `pod-haven`.
- **Needs a development build**, not Expo Go. `ios/` is generated and ignored, so change native settings in `app.config.js`.
- **`EXPO_PUBLIC_STORE_SCREENSHOTS=1`** (the `screenshots` profile) erases the library at launch and fills it with made-up shows. Use it only for store screenshots, never ship it, and don't take visual baselines from it.
- **Accounts are missing** from any build without the two `EXPO_PUBLIC_*` values in `.env.example`. Production's are in `eas.json` and aren't secret, because every copy of the app contains them. Development builds read `.env.local`.
- **Launchbay's simulator builds never show the Account section.** They're unsigned, so iOS refuses them the keychain (`A required entitlement isn't present`) and `openSync` fails. Re-signing the finished app doesn't help. Test accounts in a development build, or in one that Xcode signs while building.
- **`LOGIN_SECRET`** signs every device's login. Changing it signs everyone out.
- **Database queries on screen** use `db/hooks/useLiveQuery.ts`, not Drizzle's own hook, which freezes the app when thousands of rows change.
- **Anonymous usage counts and error reports** (`services/analytics/analytics.ts`) go to PostHog with its own library. One PostHog project is shared by all our apps, so filter by `app` = `podpocket` (the website, in `site/layout.html`, is `podpocket-site`). Count only what's in `Events`, never a podcast, episode, feed address or search, and never tie it to the account. `clean.ts` removes the link that opened the app and every error message that isn't one of React Native's own, because those can quote a feed address. It's off, with its setting hidden, without `EXPO_PUBLIC_POSTHOG_KEY`, which only the production profile has, and in screenshot builds. EAS rejects empty env values in `eas.json`. The policy says IP addresses aren't kept, so "Discard client IP data" must stay on in PostHog.
- **Source maps:** production builds send them to PostHog (`POSTHOG_UPLOAD` in `eas.json`, read by `app.config.js`) and fail unless the Mac has run `bunx hog auth login`. Updates sent with `eas update` don't, so errors from one can't be read until its maps are uploaded. Native crashes aren't reported.
- **App Privacy:** keep `privacyManifests` in `app.config.js`, `store/app-store.md` and the policy saying the same thing. The policy is in two places: `site/privacy.html` (podpocket.app/privacy) and vellapps.com/privacy/apps/podpocket, which the app and the listing link to.
- **Expected noise in the log:** "can not be found in the Objective-C definition of the TrackPlayerModule". We don't use those sleep timer methods.
- There is no CarPlay or Android Auto support.
