# Podpocket: App Store listing (en-US)

Everything App Store Connect asks for before version 1.0 can go to review. Limits are App Store Connect's.

## App information

- Name (9/30): Podpocket
- Subtitle (29/30): Podcasts, kept on your device
- Category: primary Entertainment, secondary News
- Content rights: shows third-party content. Episodes, artwork and notes come from the public feed of each podcast a person follows, straight from its own host. Search and popular shows use Apple's public podcast directory, with the Listen on Apple Podcasts badge linking each one to its show there. Answered "Yes, and I have the necessary rights".
- License agreement: Apple's standard EULA

## Promotional text (115/170)

Follow your favorite podcasts, build a queue and pick up where you left off. No account needed, and no ads from us.

## Keywords (91/100)

podcast player,offline,queue,sleep timer,chapters,transcript,bookmarks,opml,rss,audio,shows

## Description (1334/4000)

Podpocket is a podcast player for iPhone and iPad that keeps your library on your device.

A QUEUE THAT FILLS ITSELF
Follow a show and its episodes go into your queue, newest first. Already a listener? Show Podpocket the last one you heard and it skips the rest.

PICK UP WHERE YOU LEFT OFF
Podpocket remembers your place in every episode. Set a speed for each show, choose how far the skip buttons go, and fall asleep with the sleep timer.

SAVE THE GOOD PARTS
Bookmark a moment, give it a name and jump back to it later. When a show publishes chapters, notes or a transcript, they're in the player.

LISTEN OFFLINE
Download episodes before a flight or a long drive.

FIND YOUR SHOWS
Search for podcasts, browse genres, and sort what you follow into folders. Moving from another app? Import your subscriptions from an OPML file, and export them again whenever you like.

AN ACCOUNT ONLY IF YOU WANT ONE
If you use more than one device, sign in with your email address and your podcasts, queue, bookmarks and place in each episode stay the same on all of them. You can delete your account in the app at any time.

No ads from us, and no tracking across other apps or websites. Podpocket counts which features get used, under a random ID and never with what you listen to, and you can turn that off. Podcasts may contain their own ads.

## URLs and copyright

- Support: https://vellapps.com/support/podpocket
- Privacy policy: https://vellapps.com/privacy/apps/podpocket
- Copyright: 2026 Vellapps LLC

## App Privacy answers

Same as `privacyManifests` in `app.config.js`. Nothing is used for tracking.

| Data | Purpose | Linked to the person | Why |
|---|---|---|---|
| Email Address | App Functionality | Yes | Optional sign-in |
| User ID | App Functionality | Yes | Optional account |
| Product Interaction | App Functionality, Analytics | Yes | Listening history and places, with an account. Also which screens and features get used, which is not linked to the person (PostHog) |
| Other User Content | App Functionality | Yes | Podcasts, folders and bookmarks |
| Device ID | App Functionality, Analytics | No | Random installation ID sent when checking for updates (Expo), and the random ID usage and errors are reported under (PostHog) |
| Crash Data | App Functionality, Analytics | No | The error when an update doesn't start (Expo), and errors in the app's code (PostHog) |

## Age rating

Unrestricted web access: no (links in show notes open in an in-app browser). Podcasts can contain mature material that Podpocket doesn't choose, so answer the mature-content questions for what a person could find in Apple's podcast directory.

## Notes for App Review

No account is needed: an account only keeps a person's own devices the same, and everything else works without one.

To try an account, open Settings > Account > Sign in and enter any email address you can open. We email a 6-digit code, and the same form creates the account. There are no passwords. To remove the account, use Settings > Account > Delete account.

Podpocket plays audio in the background. To try it, play any episode and lock the device.

Episodes come from each podcast's public RSS feed, which its publisher provides for podcast apps, and are streamed or downloaded from the publisher's own host. Search and popular shows use Apple's public podcast directory, and each result has the Listen on Apple Podcasts badge, linked to that show. The shows in the screenshots are made up.

## Screenshots

App Review turned down plain screenshots for another of our apps, so these are captioned panels that tell a story. The shows and covers are made up (`services/screenshots.ts`).

1. `launchbay build --platform ios --simulator --profile screenshots`
2. `scripts/screenshots.sh` captures the screens from that build
3. `bun scripts/frame-screenshots.ts` adds the captions, which are in the script

App Store Connect requires the iPhone 17 Pro size (1206 x 2622) and the 13-inch iPad size (2064 x 2752). iPhone gets six panels and iPad three.
