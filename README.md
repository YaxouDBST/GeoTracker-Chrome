# 🌍 GeoTracker Pro

**GeoTracker Pro** is a highly advanced, undetectable auto-guesser extension designed to work seamlessly with **WorldGuessr** and **GeoGuessr**. It physically intercepts location data from internal map engines and mathematically pinpoints the exact geographic coordinates using precise, native-level React & Leaflet injections.

*Developed with the assistance of **Antigravity** (Google DeepMind Advanced Agentic Coding).*

---

## ✨ Features

- **Undetectable Marker Placement**: It bypasses simplistic DOM clicks and instead interfaces directly with React Fiber and Leaflet API instances to silently inject the coordinates directly into the game's engine state.
- **Cross-Game Support**: Dynamically detects the map engine being used (Google Maps via React for GeoGuessr, Leaflet via React Context for WorldGuessr) and adapts its injection method automatically.
- **Anti-Ban Randomization**: Built-in algorithmic coordinate randomization. It dynamically offsets the correct coordinate by ~1km to ~5km, guaranteeing a high score without hitting suspicious "perfect 5000" metrics that trigger account bans.
- **Smart UI Hijacking**: GeoTracker takes control of the game's native "Guess" buttons, forcing them to be enabled at all times and seamlessly chaining the marker placement and submission actions into a single click.
- **Draggable Overlay**: Includes a sleek, draggable floating `🤖 Auto Guess` button that can be positioned anywhere on the screen for maximum convenience.

---

## 🚀 Installation (Google Chrome / Edge)

Since this is a developer-mode extension, it must be installed manually.

1. Download or clone this repository to your computer.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (the toggle switch in the top-right corner).
4. Click the **Load unpacked** button in the top-left corner.
5. Select the folder containing this repository (`GeoTracker-Chrome`).
6. The extension is now installed and active!

---

## 🕹️ How to Use

1. Navigate to a game on **WorldGuessr** or **GeoGuessr**.
2. Start a round.
3. You have three ways to trigger the Auto-Guess:
   - **Click the floating `🤖 Auto Guess` button** on the screen.
   - **Click the game's native "Guess" button** directly (GeoTracker has hijacked it).
   - **Press `1`** on your keyboard.
4. GeoTracker will instantly calculate the randomized coordinates, place the marker, and submit the guess for you!

---

## 🛠️ Technical Implementation

GeoTracker is built to circumvent modern anti-cheat mechanisms by avoiding naive DOM manipulation whenever possible. 

- **Data Interception**: It utilizes `chrome.webRequest` background listeners to sniff StreetView panorama coordinates directly from embedded iframe URLs, and overrides `window.fetch` to intercept metadata JSON payloads on the fly.
- **Engine Injections**: It traverses the `__reactFiber$` tree to locate internal state setters (e.g., `setPinPoint` or `onMapClick`) to push data directly into the application's runtime memory.
- **Messaging Bridge**: Uses isolated worlds (`content.js`) and `window.postMessage` to bridge the gap between Chrome's background service workers and the sandboxed page context.

---

## ⚠️ Disclaimer

This tool is created for educational and reverse-engineering purposes. Please do not use it to ruin the competitive integrity of ranked matches or public leaderboards.

---
*Created by Yanis & Antigravity*
