# Median (Android/iOS wrapper) configuration for DEALT

## Offline support

The service worker precaches the game shell, hashed JS/CSS and the built-in question deck. Open the app online once and let the first load finish; later launches work offline. Cards you add on a device and the game in progress are stored locally and need no connection.

- Android: service workers work in the Median WebView without extra setup.
- iOS 14+: add the exact production domain to App-Bound Domains and enable service workers in the iOS project.
- Disable Median's native offline error page if it covers the cached interface.
- After each deployment, open the app online once so the new cache can install.

Test a production APK by opening it online, closing it, enabling airplane mode and reopening it. Home, player setup, the randomizer, shuffling, card reveal, history and settings should all work.

## Gestures and navigation

- Swipe Navigation: ON. The game creates a history entry per screen, so the Android back gesture returns to the previous screen.
- Pull-to-Refresh (Android and iOS): OFF. It would interrupt play. The site also blocks browser overscroll.
- Pinch-to-Zoom: OFF. The page also blocks common zoom gestures; browser or OS accessibility zoom cannot be guaranteed blocked.
- Do not add a native Refresh button. Keep internal navigation in the same WebView.
- If a native navigation bar is used, map Back to the WebView history action, not the home URL.

## After changing settings

1. Deploy to Vercel.
2. Confirm Median points at the production URL.
3. Rebuild the APK.
4. Uninstall older test builds or clear their WebView cache before testing.
