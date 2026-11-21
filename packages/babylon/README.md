[![npm](https://img.shields.io/npm/v/@spacexr/spatial-label-layout-babylon)](https://www.npmjs.com/package/@spacexr/spatial-label-layout-babylon) [![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

# @spacexr/spatial-label-layout-babylon

Babylon.js adapter for [`@spacexr/spatial-label-layout-core`](https://www.npmjs.com/package/@spacexr/spatial-label-layout-core): it gives the solver the views of the camera, and places the 3D objects of the application where the layout puts their labels, with a leader from each to its pin.

The labels are objects the application builds itself: an extruded tag, a textured plane, a group of meshes. The adapter writes their position, orientation and scaling, or leaves the orientation to a Babylon.js billboard mode. It draws no text of its own.

## Install

```bash
npm install @spacexr/spatial-label-layout-babylon @spacexr/spatial-label-layout-core
```

`@babylonjs/core` 9 is a peer dependency. `@babylonjs/loaders` and `@babylonjs/serializers` are optional ones, needed only to read and to write glTF labels.

## Use

```ts
import { BabylonLabelLayout } from "@spacexr/spatial-label-layout-babylon";

const layout = new BabylonLabelLayout({
  scene,
  labels: {
    // Called once per label: returns the object that shows it, with its local size.
    create: (label) => ({ node: buildMyTag(label), width: 2, height: 0.8, front: "+z" }),
  },
  leaders: { width: 1.5 }, // pixels
});

layout.engine.setAnchorPosition("summit", { x: 0, y: 2, z: 0 });
layout.controller.addLabel({
  id: "label-summit", anchorId: "summit", position: { x: 0, y: 2, z: 0 },
  dimensions: { width: 120, height: 48 }, sizing: "screen",
  priority: 1, visible: true, enabled: true,
});
```

The layout advances before each render of the scene. An application that runs its own frame loop passes `autoTick: false` and calls `layout.tick()` once the camera of the frame is set. `layout.dispose()` releases the label objects and the leaders.

## Label objects

`create` returns a `BabylonLabelNode`:

| Member | Meaning |
|---|---|
| `node` | A `TransformNode` with no parent that moves it. Its local x axis reads to the right, its local y axis upward. |
| `width`, `height` | Its size along local x and y, before scaling, in any unit. The adapter scales the node so that this size shows as the size the layout gives. |
| `front` | Local z direction the readable face looks toward: `"-z"` (default, as the planes Babylon.js builds) or `"+z"`. |
| `dispose` | Releases what the node owns. Default: `node.dispose()`. |

By default the node is oriented from the axes the layout measured the label with, not from a billboard mode of the engine, so the quad drawn is the quad solved. Leave `billboardMode` at 0 on it.

### Native billboards

An application that would rather let Babylon.js turn its labels passes `orientation: "native"`:

```ts
const layout = new BabylonLabelLayout({
  scene,
  labels: { orientation: "native", create: (label) => ({ node: buildMyTag(label), width: 2, height: 0.8 }) },
});
```

The renderer then sets `billboardMode` to `BILLBOARDMODE_ALL` on each node when it creates it, resets its rotation to identity, and from there on writes only its position and scaling. `front` still applies: a node whose face looks toward +z gets a mirrored depth, since the Babylon.js billboard turns local -z toward the viewer.

`BILLBOARDMODE_ALL` copies the rotation of the camera, so the label stays parallel to the image plane. That is what the default orienter of the core, `ScreenAlignedOrienter`, assumes; the tests check that both give the same axes in left- and right-handed scenes. `BabylonLabelLayout` throws if the engine it is given uses another orienter. Babylon.js has no mode that matches `ViewpointOrienter`: `BILLBOARDMODE_USE_POSITION` aims the node from its scaled local space, and the non-uniform scaling of a label bends that aim. Keep `orientation: "layout"` for viewpoint or fixed orientation, and for the `X`, `Y` and `Z` modes.

Babylon.js orients the node for the camera it renders with, and the layout solves for the camera it reads. With a `camera` option different from the camera that draws the scene, the two disagree. In WebXR each eye gets its own billboard while the solver places a quad facing the head: the gap is small, but the quad drawn is no longer exactly the quad solved. `engine.configure()` must also keep a screen-aligned orienter; the check runs only when the layout is built.

## Leaders

A leader is a polyline in the world, pin first. Each segment is a thin cylinder, so straight, elbow and polyline routes are all drawn, with a width in pixels (`widthUnit: "screen"`, the default here) or in world units. `material` gives a material per leader, and `configure` is applied once to each segment mesh (rendering group, metadata).

## Camera

`BabylonCameraProvider` reads the active camera of the scene, or the one given as `camera`. The viewport is in CSS pixels by default (`pixels: "css"`), and so is every pixel quantity of the layout: screen-sized labels, `paddingPx`, `leaderLengthPx`. `pixels: "render"` uses the pixels of the render target.

View matrices are read as they are in left- and right-handed scenes, and in scenes with floating origin (large world rendering), whose view matrix holds the true world position.

A camera with rig cameras (WebXR, stereoscopic rigs) gives one view per rig camera, with the rig parent as reference view. Call `bumpReferenceFrame()` on the provider when an XR session starts or ends. This path has not run in a headset yet.

## glTF labels: `SPACEXR_label`

A glTF node may declare itself a label. The extension is defined in [`@spacexr/spatial-label-layout-core`](https://www.npmjs.com/package/@spacexr/spatial-label-layout-core) (types, defaults, `parseSpaceXrLabel`), with no renderer behind it. This package reads it into Babylon.js nodes, writes it back, and presents the nodes that carry it.

```json
"SPACEXR_label": {
  "id": "3f6c1e2a-8b4d-4c7e-9a1f-2d5b6c7e8f90",
  "type": "photo360",
  "facing": "screen",
  "size": { "referenceHeight": 0.35, "pixels": 14 },
  "overlay": true,
  "leader": { "color": [0.87, 0.47, 0.01], "width": 1.6, "anchorRadius": 6 },
  "priority": 1,
  "userData": { "capturedAt": "2026-06-12", "heading": 214 }
}
```

A label is an object made to be read. The origin of its node is where it stands. The point it names, its anchor, is given by `anchor`: a position in the frame of the parent of the node, as the translation of the node, on the ground the client displays when `ground` is given. A leader links the label to its anchor. With `leader` and no `anchor`, the anchor is the origin of the node, as before version 0.6 of the GeoModels v2 specification; a label with neither names nothing but its own place and has no leader. It reads along its local +X axis, its height along +Y, its face toward +Z. Every property is optional.

| Property | Role |
|---|---|
| `facing` | `screen`: the label stays parallel to the screen. Without it, it keeps the orientation of the glTF. |
| `size` | The length `referenceHeight` of its local +Y axis takes `pixels` CSS pixels on screen. Without it, its size is metric. |
| `overlay` | The label is drawn over the rest of the scene, never occluded. |
| `leader` | The style of the line that links the label to its anchor. Without `anchor`, it also makes the origin of the node the anchor. |
| `anchor` | The point the label names: `position` in the frame of the parent of the node, and `ground` (`{ offset }`) to stand it on the displayed ground. |
| `priority` | Labels of higher priority move less and are hidden last. Defaults to 1. |
| `group` | The group the label is laid out in: labels of different groups neither push one another apart nor declutter one another. Defaults to one group for all. |
| `arranged` | `false`: a label with a leader stays on its node, presented as a label without a leader (`facing`, `size`); only its leader, straight, and the mark of its anchor are drawn. Defaults to true. |
| `id` | Identity of the label, apart from the names of its node and meshes: a UUID, read and written in lower case. |
| `type` | What kind of label it is, in the words of the application: `photo360`, `place`... |
| `userData` | A JSON object the application attaches to the label, carried as it is. |

`leader.color` is linear RGB, white by default; `leader.width` is in pixels, 1.5 by default; `leader.anchorRadius` is the radius in pixels of the mark drawn on the anchor, 0 by default for no mark. The extension is listed in `extensionsUsed` and never in `extensionsRequired`: a client that does not know it shows the node with the transform written in the glTF.

A malformed extension is ignored whole on reading, so the exporter leaves out an `id` that is not a UUID, with a warning, rather than lose the label. `crypto.randomUUID()` gives a valid one. `userData` must hold JSON only: no functions, dates or non-finite numbers.

Reading, with `@babylonjs/loaders`:

```ts
import "@babylonjs/loaders/glTF/2.0/index.js";
import { LabelRuntime } from "@spacexr/spatial-label-layout-babylon";
import { registerSpaceXrLabelLoader } from "@spacexr/spatial-label-layout-babylon/gltf-loader";

registerSpaceXrLabelLoader();
const labels = new LabelRuntime(scene, { hides, layout });
```

An application finds its labels back with `labels.findLabel(id)`, whatever the case of the id, and `labels.labelsOfType(type)`; `getNodeLabel(node)` gives the whole declaration, `userData` included. Two labels with the same id get a warning when the second is attached, and `findLabel` gives the first until it leaves.

The loader declares the label on the Babylon node it creates and attaches the node to the `LabelRuntime` of the scene it loads into. A scene has one runtime at most; without one, the declaration is kept and the node is not presented. `layout` holds settings of the layout engine, merged over the defaults: the length of the leaders, the gap between labels, the routing of the leaders. `hides(anchor, eye)` tells when the scene hides an anchor, the far side of a globe for instance: the label and its leader are then hidden.

Writing, with `@babylonjs/serializers`:

```ts
import { setNodeLabel } from "@spacexr/spatial-label-layout-babylon";
import { registerSpaceXrLabelExporter } from "@spacexr/spatial-label-layout-babylon/gltf-exporter";

registerSpaceXrLabelExporter();
setNodeLabel(node, { facing: "screen", size: { referenceHeight: 0.35, pixels: 14 }, overlay: true, leader: { anchorRadius: 6 } });
```

An application that holds its own copy of Babylon.js passes its `GLTFExporter` to `registerSpaceXrLabelExporter`.

How the runtime presents a label:

- **Anchor.** The node is the anchor and is never moved: something else may place it, on the ground for instance. What the node holds is put under a body node, which the runtime turns, scales and moves.
- **Facing.** A label that faces the screen looks along the axis of the camera, toward the viewer, not at the position of the camera: labels are parallel to one another, and two neighbours never cut through each other. In a headset, where the plane of the screen turns with the head, the label faces the head.
- **Size.** The label is scaled by `pixels × m / H`: `H` is the reference height in the scene with the authored scale, `m` the length a CSS pixel covers at the view depth of the anchor.
- **Overlay.** The meshes of the label go to a rendering group drawn last on a cleared depth buffer. Overlays are drawn back to front, the depth buffer cleared between two of them: each one covers those behind it, and its own parts still hide one another.
- **Leader.** A label with an anchor is handed to a `BabylonLabelLayout`. It stands on its node when nothing is in the way, is moved around it where it would cover another label, the least important ones hidden where they cannot all fit, and the leader is drawn to the anchor. The runtime draws the anchor mark, and stands an anchor with `ground` on the ground the `ground` option of `LabelRuntime` gives. An anchor the scene hides (the `hides` option) takes its leader and its mark away; the label stays while its own place shows.

Limits: a label with a leader the layout arranges always faces the screen, since the layout places a rectangle of the screen (one with `arranged: false` keeps its own orientation); leaders share one width, that of the first label that has one; a mesh shared by several nodes is one Babylon mesh with instances, drawn in one rendering group; in a headset, how a pixel maps to an angle of view is not settled.

## The pieces

`BabylonLabelLayout` builds the three ports and a controller. They can be used on their own with a `LabelLayoutController` of the core:

- `BabylonCameraProvider` (`CameraProvider`)
- `BabylonLabelRenderer` (`LabelRenderer`)
- `BabylonLeaderRenderer` (`LeaderRenderer`)

## License

Apache-2.0
