# Echo, Map, Move

An interactive course on how a robot could scan your arm. Live at <https://pzhang18.github.io/>.

| Page | Topic |
|---|---|
| `ultrasound.html` | **Echo**: waves, echoes, resolution, beamforming, B-mode, artefacts, Doppler, 3D ultrasound |
| `imaging.html` | **Map**: volumes, segmentation, U-Net, metrics, rigid and deformable registration, ICP |
| `robotics.html` | **Move**: kinematics, planning, trajectories, PID, dynamics, force control, Kalman filter, visual servoing |
| `capstone.html` | **Together**: all three combined in one closed loop |
| `glossary.html` | Definitions, also shown when hovering dotted words in the chapters |

## Run it

It is a static site with no build step and no network dependencies. Open `index.html` in a browser, or run
`python3 -m http.server` and visit <http://localhost:8000>.

## How it is organised

- `assets/js/core.js`: theme, contents list, quizzes, challenges, and the toolkit used by every demo (`EMM.demo`, sliders, canvas views, plots)
- `assets/js/phantoms.js`: the B-mode ultrasound simulator, the virtual upper arm, and the robot drawing
- `assets/js/ultrasound.js`, `imaging.js`, `robotics.js`, `capstone.js`: the demos, one file per chapter
- `assets/js/glossary.js`: all definitions
- `assets/css/site.css`: styles, light and dark

To add a demo, put `<figure class="demo" data-demo="name">` in a page and register it with
`EMM.demo('name', (d) => { ... })`. Challenges are `<li data-goal="id">` items that the demo ticks off with
`d.done('id')`. If you change the number of challenges, update `data-total` in `index.html`.

All images are synthetic. No patient data is used. The simulations are simplified for teaching and are not
medical advice or a safety reference.

## Bundled libraries

[KaTeX](https://katex.org) (MIT), and the fonts Gabarito and Atkinson Hyperlegible Next and Mono (SIL OFL 1.1).
Licences are next to the files.
