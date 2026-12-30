# Ahmedabad Metro Simulator

A playable 3D Three.js driving simulator where you operate a three-coach metro train from **Vastral Gam** to **Thaltej Gam** (18 stations) in Ahmedabad.

## Running Locally

Because the project uses native ES modules (`<script type="module">`), serve the directory over HTTP rather than opening `index.html` directly via `file://`:

```bash
npx serve .
```

Or with Python:

```bash
python -m http.server 8000
```

Then open the local URL in your browser.

## Folder Structure

```text
├── index.html                  # Application entry point & DOM layout
├── package.json                # Project metadata & dev server script
├── README.md
├── styles/
│   ├── base.css                # Global resets, typography, and panels
│   ├── loading.css             # Loading screen overlay
│   ├── menu.css                # Main menu, settings, and controls table
│   └── hud.css                 # In-game HUD, speedometer, and modals
└── src/
    ├── main.js                 # Boot sequence, main loop, and global debug handle
    ├── config/
    │   ├── route.js            # Station list, track geometry, curves, and transforms
    │   └── settings.js         # Graphics/time/audio settings & localStorage persistence
    ├── engine/
    │   ├── three.js            # Three.js CDN loader, DOM helper ($), and error handling
    │   ├── renderer.js         # WebGLRenderer, scene, camera, sky shader, and bloom passes
    │   └── materials.js        # Procedural textures, PBR materials, and mesh merge helper
    ├── world/
    │   ├── city.js             # Chunked track, viaduct, tunnel, buildings, flyovers, skyline
    │   ├── stations.js         # Elevated/underground stations, signals, and station lights
    │   └── traffic.js          # Road and flyover vehicles (autos, buses, cars, bikes)
    ├── entities/
    │   ├── train.js            # Three-coach train, streamlined nose, doors, bogies, cab
    │   ├── person.js           # Procedural passenger and driver meshes
    │   └── passengers.js       # Station crowd placement, boarding/alighting, and movement
    ├── systems/
    │   ├── state.js            # Shared simulation state and input key map
    │   ├── simulation.js       # Physics, ATP/signals, door interlocks, mission logic
    │   ├── sceneSync.js        # Per-frame 3D world sync and settings application
    │   ├── camera.js           # Cab, exterior orbit, front, side, and platform cameras
    │   └── audio.js            # Web Audio synthesis and multilingual TTS announcements
    └── ui/
        ├── hud.js              # HUD updates, cab dashboard canvas, and modal dialogs
        ├── menu.js             # Main menu, settings, and controls panel bindings
        └── input.js            # Keyboard, pointer/orbit, wheel, and touch button input
```
