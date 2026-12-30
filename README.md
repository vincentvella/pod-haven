# Podpocket

A podcast player for iPhone and iPad, built with Expo. The library lives on the device. Signing in is optional and keeps a person's own devices the same.

## Run it

Podpocket needs a development build, because Expo Go doesn't include its audio player or widget.

```bash
bun install
bunx expo run:ios
```

After that, `bun start` is enough until native code changes.

```bash
bun run test
bun run typecheck
```

## Where things are

- `app/`: screens (Expo Router)
- `services/`: playback, feeds, downloads, OPML, notifications
- `db/`: the library on the device (Drizzle and SQLite). After changing `db/schema.ts`, run `bun run generate:migration`
- `sync/`: what syncs, shared by the app and the cloud
- `cloud/`: the sync server, a Cloudflare Worker with one Durable Object for each account
- `widgets/`: the Now Playing widget and Live Activity
- `store/app-store.md`: the App Store listing
- `site/`: podpocket.app. `bun run site` builds it into `site/dist`

## Sync

Sync uses [tidesync](https://github.com/vincentvella/tidesync), with Clerk for sign-in. Copy `.env.example` to `.env.local` and fill it in. Without those values, the app is built without sync.

To run your own server, set your sign-in service and domain in `cloud/wrangler.jsonc`, then:

```bash
bunx wrangler secret put CLERK_SECRET_KEY -c cloud/wrangler.jsonc
bunx wrangler secret put LOGIN_SECRET -c cloud/wrangler.jsonc
bunx wrangler deploy -c cloud/wrangler.jsonc
```

Older versions of the app stay in use. Before changing `sync/definition.ts`, read "Changing it later" in tidesync's README, and deploy the server before the app.
