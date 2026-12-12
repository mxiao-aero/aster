# Aster

**Parametric configurator for a small jet-powered research UAV.**

Aster is a self-contained browser app (plus a Node command-line tool) that builds a fully lofted 3D airframe from about 80 design parameters, checks internal packaging clearances, inspects surface quality, and exports CAD-ready STEP geometry and a geometry-only structural idealization for FE work.

Everything runs locally. There are no dependencies beyond a modern browser (WebGL 2) and, for the CLI, Node.js 18+ standard library.

> Aster models an original civil atmospheric research demonstrator. Dimensions are assumed, internal parts are layout volumes, and the landing gear poses are illustrative. It is a conceptual design tool, not a certified or analysed design.

---

## Quick start

### Use the app (no install)

Open **`Aster.html`** in Chrome, Edge, Safari or Firefox. That single file contains the whole app, styles and reference images.

### Use the CLI

```bash
node study.cjs                                   # evaluate the baseline design, print JSON
node study.cjs --input examples/baseline.json --out runs/baseline --step --fea
node study.cjs --input examples/span-sweep.json --out runs/span-sweep
```

### Rebuild `Aster.html` after editing the source

```bash
npm run build        # same as: node source/bundle.cjs
```

---

## The app

| Area | What it does |
| --- | --- |
| **Viewport** | Orbit (drag), zoom (scroll), pan (shift-drag). Preset views: 3D, Top, Side, Front, Fit. |
| **Display modes** | *Exterior* (outer loft), *Packaging* (internal layout volumes, toggle layers on/off), *Section* (longitudinal cutaway), *Structure* (spars, ribs, frames). |
| **Surface tools** | Patch edges (wireframe of the Bezier patch layout), zebra reflection lines for checking curvature continuity, and an overlay to compare against the concept reference images. |
| **Design tab** | Sliders plus numeric fields for every parameter, grouped by subsystem. Changed values are highlighted. Airfoil editors for root and tip sections. |
| **Checks tab** | Packaging clearance checks with margins (see list below). The footer badge shows pass count or number of alerts. |
| **Study tab** | Summary metrics, a downloadable study JSON, and the structural idealization / FE export dialog. |
| **Inspect outer loft** | Samples the skin for folded patches, boundary mismatch and transverse crossings, and reports enclosed volume and wetted area. |
| **History** | Undo / redo (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, up to 100 steps) and Reset to baseline. |
| **Open / Save** | Load or save the design as an `aster-1` JSON file. |
| **Export STEP** | Writes the exterior as an ISO 10303-21 (AP214) B-spline surface model. Individual parts can also be exported from the Packaging selection panel. |

The footer shows live span, length, wing area, aspect ratio and fuel tank volume.

### Parameter groups

| Group | Parameters |
| --- | --- |
| Fuselage | Body length, width, depth, sidewall fullness (superellipse exponent), nose fullness, aft rise, nose tip bluntness |
| Body section | Section style (0 round, 1 chined), chine height, upper and lower sidewall angles, crown and keel fullness, nose chine run |
| Main wing | Span, root LE station, root chord, taper, LE sweep, dihedral, tip twist, flap chord, flap/aileron break, aileron chord |
| Airfoils | Root and tip thickness, camber and camber station (NACA 4-digit, CST, or NACA 6-series families) |
| Wing fairing | Runout beyond body, LE and TE extensions, upper and lower shoulder angles, blend fullness, planform fillet |
| V-tail | Root runout, leading blend, panel length, V angle, sweep, taper, ruddervator chord |
| Dorsal inlet | Lip station, mouth width and height, lip shape and rounding, entry run, S-duct bend station and height, diverter gap, mid-section area, lateral offset, diverter wedge angle and nose rounding, cheek blend fullness and bulge |
| Engine envelope | Engine face station, vertical position, case diameter and length |
| Landing gear | Extension pose, nose and main pivot stations, track, ground offset, tyre diameter, bay allowance |
| Science bay | Rack centre, length, width, height and height offset |
| Wing structure | Ribs per wing, forward and rear spar, tank start and end, extra body frames, frame depth, cap width, web thickness |
| Hinges & actuators | Flap, aileron and tail poses, actuator diameter and attachment points |

Run `node study.cjs --schema` for the full list with IDs, units, defaults, bounds, step sizes and hints.

### Chined fuselage option

Set **Section style** to `1` (Design tab, *Body section*) to switch from the round superellipse body to a chined one. Each cross-section becomes two superellipse lobes, upper and lower, that meet at a sharp side chine:

- **Chine height** places the chine above or below the section centre (fraction of half-depth).
- **Upper / lower sidewall angle** set how far each sidewall leans inward from vertical at the chine. Each lobe is pinched near the chine by `w(u) = u(1 - u)`, so the sidewall starts at the requested angle while the crown and keel keep their full width.
- **Crown / keel fullness** are the superellipse exponents of each lobe.
- **Nose chine run** is the distance from the nose tip over which the sidewall angles grow from zero (tangent, no crease) to full, so the chine starts at the nose and sharpens as it comes aft.

The chine sits on the body's 90° control line, which is the line the wing root trace attaches to. So the chine runs from the nose into the wing leading edge, comes out of the trailing edge, and continues straight aft to the outlet. In the control net it is a tagged crease: along it the surface follows the cubic B-spline of the chine points alone, so both sides share one edge curve (still watertight) but not a tangent plane. Frames, the structural idealization and the equipment-to-body clearance check all follow the chined section. The baseline (style `0`) is unchanged.

`examples/chined.json` is a ready-made chined design. `examples/chined-clean.json` adds a pointed nose, straight-in wing edges and a wedge diverter.

### Nose, wing-root planform and diverter

- **Nose tip bluntness** (`noseBlunt`): 1 keeps the rounded baseline tip. 0 closes the body to a point by turning the first 11% of the length into an ogive. With a chined body, lower the **Nose chine run** too if you want the chine sharp right to the tip.
- **Planform fillet** (`planFillet`, default 0): seen from above, the wing and V-tail leading and trailing edges run in a straight line until they meet the body side, so the fairing only blends over and under each surface, not forward and aft. 1 restores the original curved fillets.
- **Diverter wedge angle** (`divSweep`, 0 to 35°) and **wedge nose rounding** (`divRound`): 0° is the original flat shelf under the lip. Larger angles turn the diverter face below the lip into a forward-pointing wedge, apex on the centreline behind the lip, which spills the boundary layer sideways. Above about 35° the fairing net folds, so the range stops there.
- **Cheek blend fullness** (`cheekFull`) and **cheek bulge** (`cheekBulge`) shape how the dorsal fairing cheeks turn from the body into the inlet walls.

All of these except the planform fillet default to the original geometry. To reproduce the original airframe exactly, set `planFillet` to 1.

### Packaging checks

Rack to wheel wells, rack to electronics, equipment to body, clearance between main wells, powerplant to body, case to aft taper, route to equipment, route below spine, spar to hinge, rack to carry-through, carry-through web depth, duct to centre box, wheel sweep to equipment, wheel sweep to keel, actuator to rib webs, actuator to skin, link sweep to ribs, rod travel, carry-through to wells.

---

## Command-line study tool (`study.cjs`)

```
node study.cjs [--input file.json|-] [--out directory] [--step] [--assembly]
               [--internals] [--fea] [--samples 5] [--quick] [--schema] [--help]
```

| Flag | Meaning |
| --- | --- |
| `--input <file>` | Parameter file. Use `-` to read from stdin. Omit to evaluate the baseline. |
| `--out <dir>` | Write result files here. Required for `--step`, `--assembly`, `--internals` and `--fea`. |
| `--step` | Write `exterior.step` (outer skin). |
| `--assembly` | Write `assembly.step` (skin plus all internal bodies). |
| `--internals` | Write `internals.step` (internal bodies only). |
| `--fea` | Write the structural idealization as `structure.json`, `structure.vtk` (ParaView) and `structure.bdf` (Nastran bulk data include, geometry only; see below). |
| `--samples <n>` | Surface inspection sampling density per patch, 3 to 15 (default 5). |
| `--quick` | Skip the surface inspection. Faster, but volume/area are null and STEP export is disabled. |
| `--schema` | Print the parameter schema and supported airfoil families. |

STEP files are only written when the geometry inspection passes. The tool refuses to overwrite an existing STEP in the output folder. Exit code is `0` on success, `2` if any case failed or skipped STEP, `1` on a usage error.

### Input formats

A single design (what the app's **Save** button writes):

```json
{ "format": "aster-1", "parameters": { "span": 10.2, "sweep": 22 } }
```

A bare parameter object also works. Any parameter you leave out takes its default, and values are clamped to their bounds.

A batch / design sweep, either a plain array of parameter objects or a `base` plus `cases`:

```json
{
  "base":  { "length": 6.6 },
  "cases": [ { "span": 8.4 }, { "span": 10.4, "taper": 0.25 } ]
}
```

See [`examples/`](examples).

### Outputs (per case)

| File | Contents |
| --- | --- |
| `parameters.json` | The resolved, clamped parameter set (reloadable in the app) |
| `report.json` | Metrics, every packaging check with its margin, the surface inspection result and structural topology diagnostics |
| `duct-stations.csv` | Inlet duct centreline and construction width/height by station |
| `*.step` | As requested by flags |
| `structure.*` | As requested by `--fea` |

Batch runs put each case in `case-001/`, `case-002/` ... and write a `summary.csv` with one row per case (all metrics plus all parameters), ready for a spreadsheet or pandas.

### Key metrics

`reference_area_m2`, `aspect_ratio`, `span_m`, `body_length_m`, `external_volume_m3`, `outer_area_m2`, `tank_envelopes_l`, `science_rack_l`, `route_length_m`, `mouth_ratio`, `bodies`, `faces`, `nodes`, `lines`, `panels`, `geometry_pass`, `layout_pass`, `min_layout_margin_m`.

### About the Nastran / VTK export

`structure.bdf` is a coarse stick-and-panel skeleton of the primary structure, **not a runnable deck and not a converged FE mesh**. For the baseline design it holds about 650 `GRID` nodes, 1,080 `CBAR` beams (spar caps, ribs, frame members) and 560 `CQUAD4` panels (spar, rib and skin webs), in SI units, free field.

It contains no `MAT`, `PBAR`/`PSHELL` (property IDs are placeholders), `SPC`, loads or solution sequence. To use it, `INCLUDE` it in your own deck and supply those yourself. It suits early load-path and first-cut stiffness studies. `structure.vtk` is the same model for viewing in ParaView.

### Use from your own Node code

```js
const { evaluate } = require('./study.cjs');
const { result } = evaluate({ span: 10.0, sweep: 22 });
console.log(result.metrics.aspect_ratio, result.metrics.layout_pass);
```

---

## Repository layout

```
Aster.html              Built, single-file app (open this)
study.cjs               CLI / Node API for batch studies and exports
source/
  index.html            App shell template (/*STYLE*/ and /*CODE*/ placeholders)
  style.css             App styles
  model.js              Parameter schema and loft kernel: fuselage, wing, fairing,
                        V-tail, dorsal inlet S-duct, engine, gear, internals, checks
  sections.js           NACA 6-series ordinate tables (PDAS, Appendix III)
  quality.js            Surface screens: patch folds, boundary mismatch, crossings,
                        sampled volume and area
  ideal.js              Geometry-only beam/shell idealization, VTK and BDF writers
  step.js               ISO 10303-21 AP214 writer (Bezier patches as B-splines)
  view.js               WebGL 2 viewer (orbit, modes, zebra, section, picking)
  app.js                UI: editor panels, tabs, history, file I/O, dialogs
  bundle.cjs            Build script that inlines everything into Aster.html
  live.html             Minimal live-preview page (see below)
assets/                 Concept reference images embedded by the build
examples/               Sample input files for the CLI
AGENTS.md               Notes for agents and contributors changing the code
```

### Build notes

`source/bundle.cjs` concatenates `sections, model, quality, ideal, step, view, app` (in that order), inlines `style.css`, embeds the two PNGs from `assets/` as data URIs, and writes `Aster.html`.

`node source/bundle.cjs --live` adds an auto-reload hook: when the page is served from `127.0.0.1` it polls `/version` every 3.3 s and reloads (preserving the current design, view and history) when the value changes. `source/live.html` is a stripped-down viewer that uses the same `/version` polling. Neither ships with a server; any small dev server that serves the folder and returns a changing string at `/version` will work.

### Coordinate system and units

Metres throughout unless a field is labelled otherwise (degrees, % of body length `% L`, % of local chord `% c`, mm). `x` runs nose to tail, `+y` is starboard, `+z` is up.

---

## Limitations

- The structural idealization is topology only. It has no materials, section properties, constraints or load cases.
- Surface quality screens are sampled checks, not proofs of a valid or meshable surface.
- Internal components are packaging envelopes. Gear poses do not model doors or actuation kinematics.
- WebGL 2 is required for the app.
