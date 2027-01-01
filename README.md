# Seeing Inside

An interactive course on medical imaging. Live at <https://pzhang18.github.io/>.

| Page | Topic |
|---|---|
| `ct.html` | Projections, sinogram, reconstruction, Hounsfield units, windowing, dose, artefacts, contrast phases |
| `mri.html` | Resonance, T1 and T2, contrast weighting, k-space, pulse sequences, scan parameters, artefacts, diffusion |
| `ultrasound.html` | Echoes, resolution, beamforming, probes, B-mode, Doppler, 3D ultrasound |
| `segmentation.html` | Classical methods, CNNs, U-Net, training, architectures, metrics, domain shift |
| `registration.html` | Transforms, similarity, optimisation, deformable registration, ICP, learned registration |
| `glossary.html` | All definitions, also shown when hovering underlined terms |

## Run it

It is a static site with no build step and no network dependencies. Open `index.html` in a browser, or run
`python3 -m http.server` and visit <http://localhost:8000>.

## How it is organised

- `assets/js/core.js`: theme, contents list, quizzes, exercises, and the toolkit used by every demo (`SI.demo`, sliders, canvas views, plots)
- `assets/js/bodies.js`: the synthetic abdomen and head that run through all chapters, with CT and MR properties per tissue
- `assets/js/phantoms.js`: the B-mode ultrasound simulator and a virtual upper arm
- `assets/js/nn.js`: a small neural-network library (convolution, U-Net, backpropagation, Adam)
- `assets/js/weights.js`: weights of the networks that come trained, learned from synthetic patients with `nn.js`
- `assets/js/toys.js`: small synthetic training images; `assets/js/diagram.js`: animated network diagrams
- `assets/js/ct.js`, `mri.js`, `ultrasound.js`, `segmentation.js`, `registration.js`, `home.js`: the demos, one file per page
- `assets/js/glossary.js`: all definitions; the vocabulary list of each chapter is built from it
- `assets/css/site.css`: styles, light and dark

To add a demo, put `<figure class="demo" data-demo="name">` in a page and register it with
`SI.demo('name', (d) => { ... })`. Exercises are `<li data-goal="id">` items that the demo ticks off with
`d.done('id')`. If you change the number of exercises, update `data-total` in `index.html`.

All images are synthetic. No patient data is used. The simulations are simplified for teaching and are not
medical advice or a diagnostic tool.

## Bundled libraries

[KaTeX](https://katex.org) (MIT), and the fonts Archivo and Atkinson Hyperlegible Next and Mono (SIL OFL 1.1).
Licences are next to the files.
