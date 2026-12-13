<p align="center">
  <img src="docs/readme/wordmark.svg" width="266" alt="Mediary" />
</p>

<h3 align="center">Mediary for Android</h3>

<p align="center">Keep a diary on your device as a guest or sign in to manage your schedule online.</p>

<p align="center">
  <a href="#installation"><strong>Installation</strong></a> · <a href="#using-mediary">Using Mediary</a> · <a href="#development">Development</a> · <a href="#backend-setup">Backend setup</a> · <a href="#wechat-access">WeChat access</a> · <a href="#license">License</a>
</p>

<p align="center">
  <a href="https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview"><img src="docs/readme/apk.svg" alt="APK · 0.3.0 preview" /></a>
  <a href="https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview"><img src="docs/readme/android.svg" alt="Android · 7.0+" /></a>
  <a href="LICENSE"><img src="docs/readme/access.svg" alt="License · MIT" /></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

**The preview is publicly available.** Share the [public download page](https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview) with others. The Android client, account service and database deployment templates are open source under the [MIT License](LICENSE).

## Installation

**[Download Mediary 0.3.0 preview APK](https://github.com/XINGYI-PU/mediary-miniprogram/releases/download/android-v0.3.0-preview/Mediary-0.3.0-preview.apk)** · 65.3 MiB · [Release notes](https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview) · [SHA-256 checksums](https://github.com/XINGYI-PU/mediary-miniprogram/releases/download/android-v0.3.0-preview/SHA256SUMS.txt)

| Item           | Details                                                        |
| -------------- | -------------------------------------------------------------- |
| System         | Android 7.0 (API 24) or later, `arm64-v8a` or `x86_64`         |
| Application ID | `com.medidiary.app` · versionCode 3                            |
| Build          | 2026-10-30 · Development certificate · APK Signature Scheme v2 |

Download and verify the `.apk` file, then follow the Android installation prompts. If signatures conflict, keep the existing app installed to avoid losing guest records. The [original Android release](https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview) matches the public download. The current source includes changes made after that build.

<details>
<summary><strong>How do I verify the APK?</strong></summary>

Open PowerShell in your downloads folder and run the command below. Compare the result with this SHA-256 digest, ignoring letter case. If they differ, do not install the APK.

```powershell
Get-FileHash .\Mediary-0.3.0-preview.apk -Algorithm SHA256
```

```text
2a77fa47b9807d62dc646d912ccab2572d20452fec970db5b58aa86d6eeb8876
```

</details>

## Using Mediary

<details>
<summary><strong>Log doses by time</strong></summary>

In Plans, add several medicines to one time slot and enter their individual doses. In Today, mark the slot as taken or skipped. Existing records stay intact. Browse history by date to see the original medicine names, doses, notes and recorded times.

</details>

<details>
<summary><strong>Choose guest or account mode</strong></summary>

Read the privacy information on first launch. Guest mode needs no registration and stores data in SQLite on the device. Account mode uses email sign-in and requires an internet connection for reads and writes. Signing in leaves guest records on the device without uploading or merging them. Sign out to return to them.

</details>

<details>
<summary><strong>Set up reminders and language</strong></summary>

Check notification permission before enabling reminders. On Android 12 or later, also check exact alarm access. Follow the system language or select Chinese, English or Korean. Email links back into the app and reminder delivery still need physical device testing. Avoid relying solely on app reminders.

</details>

## Development

With Node.js and npm installed, run these commands from the repository root. Guest mode works without cloud configuration.

```sh
cd mobile
npm ci
npm run typecheck
npm run lint
npm test
```

On Windows, run `npm run web` from `mobile/` for a browser preview. Before building for Android, follow the [client guide](mobile/README.md) to set up the JDK and Android SDK. Supply a local `mobile/android/app/debug.keystore` that matches the Gradle configuration.

<details>
<summary><strong>Source layout and shared files</strong></summary>

| Path                                                                                      | Contents                                                                   |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [mobile/](mobile/README.md)                                                               | Expo, React Native and TypeScript client, native project, assets and tests |
| [mobile/modules/](mobile/modules/)                                                        | Android exact alarm permission module                                      |
| [mobile/backend/](mobile/backend/README.md)                                               | Supabase development environment and startup scripts                       |
| [Database migration](mobile/backend/supabase/migrations/20261013000100_mediary_modes.sql) | PostgreSQL tables, row-level policies and atomic write function            |
| [Account service](deployment/account-service/README.md)                                   | Python service, tests, configuration scripts and systemd unit              |
| [Email templates](deployment/email-templates/README.md)                                   | Sign-up verification, password recovery and email changes                  |

`cloudfunctions/api/domain.js` and `miniprogram/utils/locales.js` are snapshots of shared rules and translations used for tests and manual synchronization.

</details>

## Backend setup

Follow the [cloud setup guide](mobile/backend/CLOUD-SETUP.md) for account mode. Create `mobile/.env.local` from the [environment example](mobile/.env.example) using only client-safe values. Keep server credentials separate. This repository excludes production databases, user data, signing keys and local environment files.

With a Python virtual environment active, run these commands from the repository root. Before deployment, check your migration history, replace `api.example.com` in the email templates and configure your own sender and template IDs in the [account service](deployment/account-service/README.md).

```sh
cd deployment/account-service
python -m pip install -r requirements.txt
python -m unittest test_app test_configure
```

<a name="微信访问"></a>

## WeChat access

<p align="center">
  <a href="https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg"><img src="https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg" width="210" alt="WeChat Mini Program code for Medic Diary" /></a>
</p>

Scan the code in WeChat to open **Medic Diary**. On your phone, [save the image](https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg), open Scan in WeChat and choose the image from your album.

## License

Mediary for Android and its backend are available under the [MIT License](LICENSE). Keep the copyright and license notices when redistributing the software. The [WeChat Mini Program](https://github.com/XINGYI-PU/mediary-miniprogram) uses the MIT License. See [SHARED-LICENSE.txt](SHARED-LICENSE.txt) for shared code and [mobile/LICENSE](mobile/LICENSE) for Expo. Third-party components retain their own licenses.
