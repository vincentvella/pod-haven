# Roadmap

## Completed ✅

### UI Polish
1. ~~Strip padding from Text variants~~ — removed `py-4`/`px-4` from type defs; added `heading` variant
2. ~~Standardise type scale~~ — `heading` = 2xl bold, `title` = base semibold, `subtitle` = sm gray-400, `body` = sm gray-300
3. ~~Extract PodcastCard~~ — `components/PodcastCard.tsx` used by home + search; supports optional save button
4. ~~Polish DownloadButton~~ — icon centered over progress ring; green checkmark when done
5. ~~Polish RefreshButton~~ — fixed broken Tailwind classes; single status line
6. ~~Home screen~~ — uses PodcastCard; consistent padding; `h-3` separators
7. ~~Search screen~~ — inline search bar; genre/recent chips; "← Discover" back link
8. ~~Queue screen~~ — `p-4` cards with `rounded-2xl`; date metadata row
9. ~~Podcast detail~~ — centered artwork header; episode cards match queue style
10. ~~Player bar~~ — `slate-800` bg + `slate-700` border; drag handle; consistent control icons

### Features
11. ~~Offline support~~ — download episodes; playback from local file
12. ~~Pull-to-refresh~~ — queue and home screens
13. ~~Mark as listened / dismiss~~ — per-episode buttons on queue cards
14. ~~Mark as caught up~~ — long-press episode card on podcast page to dismiss all older
15. ~~Show/hide listened episodes~~ — toggle on podcast detail
16. ~~Custom action sheet~~ — `@gorhom/bottom-sheet` replacing `Alert.alert` modals
17. ~~Search discovery~~ — genre chips, recent searches, top podcasts list
18. ~~Bulk dismiss performance~~ — debounced `addDatabaseChangeListener` replacing `useLiveQuery`
19. ~~Loading states~~ — add/remove podcast, bulk dismiss, remove podcast
20. ~~Settings page~~ — playback speed, skip interval, auto-advance, episodes per podcast; listening stats card; OPML import/export
21. ~~Speed control in player~~ — tap badge to cycle speeds; applied via `TrackPlayer.setRate`
22. ~~Video episode support~~ — `expo-video` scaffold; detects `video/*` enclosures
23. ~~Infinite scroll~~ — queue and podcast detail auto-load more at bottom
24. ~~Sleep timer~~ — tap moon icon to set 15/30/45/60 min; long-press to cycle; pauses on expiry
25. ~~OPML import/export~~ — migrate from/to Overcast, Pocket Casts, etc.
26. ~~Per-podcast speed memory~~ — remember speed per podcast, auto-apply on load
27. ~~Up Next queue sheet~~ — swipe up on player bar; see full queue, remove tracks
28. ~~Lock screen / Control Center polish~~ — artwork, skip forward/back in Now Playing widget
29. ~~New episode notifications~~ — local notification when subscribed podcast drops a new episode
30. ~~Chapter support~~ — parse `podcast:chapters` JSON; jump between chapters in player
31. ~~Listening stats~~ — hours this week/all time, episodes completed, most-listened podcast
32. ~~CarPlay~~ — iOS `UIApplicationSceneManifest` + RNTP capabilities; manual Xcode entitlement required
33. ~~Episode show notes~~ — scrollable notes/links panel accessible from the player
34. ~~Bookmarks~~ — save a timestamp mid-episode; labeled; tap to seek back
35. ~~Search within podcast~~ — filter episode titles on the podcast detail page
36. ~~Up Next queue fix~~ — replaced missing `useQueue` (not in RNTP v4) with local hook using `getQueue` + events
37. ~~Share episode~~ — native share sheet with episode title + link; button on queue and podcast detail cards
38. ~~Per-podcast notification toggle~~ — "Notify" pill on podcast detail header; persisted per feedUrl; checked before firing notifications
39. ~~Playback history screen~~ — History tab showing listened episodes by `listenedAt` desc; relative timestamps; tap to replay
40. ~~Episode queue ordering~~ — newest/oldest first toggle in queue header; persisted setting
41. ~~Transcript support~~ — parses `podcast:transcript` RSS namespace (JSON segments / SRT / VTT / plain); player sheet with active-segment highlighting
42. ~~Podcast folders~~ — optional `folder` column; horizontal chip filter on home; assign/create/remove from podcast detail
43. ~~iOS Now Playing widget~~ — built with `expo-widgets`; small + medium families; updates on track/playing changes; artwork via a local `group-storage` native module that downscales to 180pt JPEG and writes to the app group container
44. ~~Now Playing Live Activity~~ — lock screen banner + Dynamic Island (compact/minimal/expanded); interactive play/pause, skip-back 15s, skip-forward 30s, next-track buttons routed to `TrackPlayer` via `addUserInteractionListener`
45. ~~Player card restructure~~ — ellipsis expander reveals Chapters / Notes / Transcript / Bookmarks; sleep timer moved inline with speed pill; info buttons disable when content is unavailable
46. ~~Transcript + notes linkification~~ — URL substrings in transcript become tappable indigo links; transcript segments are pressable to seek to their timestamp
47. ~~Show notes HTML rendering~~ — swapped the regex linkify approach for `react-native-render-html` so anchors, lists, and headings render natively; also pulled `<content:encoded>` into the RSS parser so full notes (not just the teaser) are stored
48. ~~Tap-to-seek on show-note timestamps~~ — `#t=MM:SS` anchors in Syntax-style show notes route through `TrackPlayer.seekTo()` instead of the browser
49. ~~Global bookmarks view~~ — segmented Listened / Bookmarks control on the History tab; bookmarks show episode + podcast context and tap plays from the saved position

---

## Backlog

### Native extensions (deferred)
- [ ] **Trim silence** — dynamically skip silent gaps during playback (requires native audio processing)
- [ ] **Volume normalization** — level out loud/quiet episodes automatically (requires native audio processing). JS-only is limited to attenuation via `TrackPlayer.setVolume()` since RN has no AudioContext/PCM access, so a user-driven per-podcast volume trim is the only realistic stopgap; deferring until we can do real DSP with `AVAudioEngine` + ExoPlayer audio processors.
- [ ] **Android Auto** — native `MediaBrowserServiceCompat` service required
- [ ] **Android widget** — Now Playing widget (requires native AppWidgetProvider; expo-widgets is iOS-only)
