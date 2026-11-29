# NEXUS DASH v1.4

## Build targets

- `npm run build:win` creates a Windows installer and portable executable in `dist/`.
- `npm run build:mac` creates macOS DMG and ZIP packages in `dist/`.
- `npm run build:all` creates both platform packages when run on a supported build machine.

## Automatic updates

The packaged app checks the GitHub Releases page for `KingButterThe3rd/nexus-dash`, downloads updates in the background, and installs them after restart. Set `NEXUS_UPDATE_FEED_URL` only if you want to override GitHub with another HTTPS update server.

To publish a release, open the repository's **Actions** tab, choose **Build and publish NEXUS DASH**, select **Run workflow**, and optionally enter release notes. The workflow increments the patch version, builds Windows and macOS artifacts on their native runners, and publishes a normal GitHub Release with the installers and update metadata. Installed copies will find that release the next time they check for updates.

For production macOS updates, distribute a signed/notarized application. Windows updates should also be code-signed for a smoother user experience.

See [CHANGELOG.md](./CHANGELOG.md) for the full release history. The same highlights are available from the `?` button inside NEXUS DASH.

## New features
- Settings panel with Nexus Blue, Violet, Emerald, Crimson, and Arctic themes.
- Choose a custom image background (up to 5 MB) or restore the default.
- Toggle whether NEXUS DASH opens automatically when signing in to Windows.
- Branded launch animation, app icon, and installer artwork.

## Build
Run `npm run build`. The Windows installer is created in `dist/`.

Settings are stored locally on this PC. The startup toggle changes the Windows login startup setting for the installed application.


## Spotify and location weather (v1.2)

- The media panel now embeds Spotify tracks, albums, and playlists. Paste a Spotify share link or Spotify URI and press **LOAD**. Spotify may ask you to sign in; playback and some controls can depend on your Spotify plan and Spotify's embed availability.
- Press **SHARE LOCATION** in the Weather panel to request your device location. NEXUS DASH does not request location on startup unless you previously shared it and left the saved location enabled. Coordinates are stored in this Windows app profile and sent to Open-Meteo to retrieve weather. Press **STOP SHARING** to clear the saved coordinates.
- If location does not work, enable Location services in Windows Settings > Privacy & security > Location, then press **SHARE LOCATION** again.


## Spotify account connection (one-time setup)

The in-app player uses Spotify's official Web Playback SDK. Spotify Premium is required for playback inside NEXUS DASH. You must create a Spotify developer app and enter its Client ID in the Spotify panel.

1. Sign in to the Spotify Developer Dashboard and create an app that uses the Web Playback SDK.
2. In the app settings, add this Redirect URI exactly: `http://127.0.0.1:43821/callback`
3. Copy the app's Client ID into the Spotify Client ID field in NEXUS DASH, then choose **CONNECT ACCOUNT**.
4. Approve access on Spotify's official sign-in page. Return to NEXUS DASH after approval.

The app uses Authorization Code with PKCE. It does not ask for or store your Spotify password. Access tokens are kept in memory while NEXUS DASH is open and are cleared when you disconnect or close the app. Spotify may change developer-app access requirements. The Web Playback SDK requires Spotify Premium. See Spotify's official docs: https://developer.spotify.com/documentation/web-playback-sdk

The bottom player shows current track artwork, title, artist, progress, and playback controls. Start a track in Spotify or select NEXUS DASH as a Spotify Connect device if needed.

## Roblox quick launch

The Roblox tile checks whether the Roblox player protocol is registered in Windows. If found, it opens the installed Roblox app. If not found, it opens the official Roblox download page.
