# Awqat for iPhone

One app for your masjid's times: snap the board, get quiet reminders and a loud Fajr with the adhan, and see the next prayer on your Home and Lock Screen. It needs iOS 26 or later.

## Put it on your iPhone

You need a Mac with Xcode 26 or later, a free Apple Account, and a cable.

1. Open `ios/Awqat.xcodeproj` in Xcode.
2. In Xcode, open **Settings**, then **Accounts**, and sign in with your Apple Account.
3. Click **Awqat** at the top of the file list. Under **Signing & Capabilities**, pick your name as the **Team** for both **Awqat** and **AwqatWidgets**.
4. If Xcode says the name is taken, change `dullahcrypto` to something of your own in both bundle identifiers, in the App Group, and in `Storage.group` in `Shared/Model.swift`.
5. Plug in your iPhone and unlock it. On the phone, turn on **Developer Mode** in Settings, under Privacy & Security.
6. Pick your iPhone at the top of Xcode and press the play button.
7. The first time, the phone may ask you to trust the app in Settings, under General, then VPN & Device Management.

With a free account the app stops opening after 7 days. Press play in Xcode again to renew it; your times and alerts stay.

## How it works

| Folder | What's in it |
| --- | --- |
| `App` | The screens, the camera and the board reader |
| `Shared` | Times, alert planning, alarms, looks and what the widgets draw |
| `Widgets` | The Home Screen and Lock Screen widgets |
| `Tests` | Checks on the times, the alert plan, the board reader and the adhan cut |

- **Loud alerts** use Apple's AlarmKit, so they ring on silent. The adhan is a recording you choose. Apple plays an app's own sound once, for under 30 seconds, so the app keeps the first 29 seconds.
- **Fajr backup** is a second alarm 5 minutes after the first, with the normal tone. Stop cancels it for that day.
- **Quiet alerts** are normal notifications.
- **The board** is read on the phone. If a prayer is missing, the photo goes to the Awqat worker's AI reader.
- **Qur'an, Qibla, Hadith and the rest** open from the web app, so they need the internet.
