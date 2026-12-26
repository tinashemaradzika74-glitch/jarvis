# JARVIS V1

## Files (all go in the top level of the repository, not in folders)
| File | What it does |
|---|---|
| index.html | The page: header, visualizer, chat, input, settings |
| style.css | Colours, layout, animations |
| app.js | Buttons, chat, settings |
| README.md | This guide and progress tracker |

Added later: `worker.js` (V2, the private backend on Cloudflare), `manifest.json`, `icon.png` and `sw.js` (V8).

## Put it online from your iPhone
1. In the Claude app, save each of the 4 files to the **Files** app. Keep the names exactly as they are.
2. In Safari, sign in at github.com. Create a new repository named `jarvis`, set it to **Public** (needed for free GitHub Pages), and tap **Create repository**.
3. Tap **uploading an existing file**, choose the 4 files, then **Commit changes**.
4. Open the repository's **Settings > Pages**. Under **Source** choose **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
5. Wait a few minutes, then open `https://YOUR-USERNAME.github.io/jarvis/`.

If a button is missing, use Safari's page menu and choose **Request Desktop Website**.

**Never upload API keys to this repository. Do not paste them into chat either.** In V2 they go into Cloudflare's secret settings.

## V1 test checklist
- [ ] Dark screen with spinning blue rings
- [ ] Typing a message and tapping Send shows it, then a placeholder reply
- [ ] Mic shows a "stage V3" message
- [ ] Settings opens; turning off "Sir", then Clear chat, removes "Sir" from the greeting
- [ ] That setting is still off after reloading

## Progress
- [x] V1 Interface
- [ ] V2 Groq AI (plus a passcode so strangers can't use your backend)
- [ ] V3 Voice recognition
- [ ] V4 ElevenLabs speech
- [ ] V5 Weather
- [ ] V6 Memory
- [ ] V7 Settings
- [ ] V8 iPhone optimisation and Home Screen install
- [ ] V9 Testing
