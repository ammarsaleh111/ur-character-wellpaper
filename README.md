# Ur Character Wallpaper

Create a library of 3D brick characters and use any selection of them together in one interactive wallpaper. Each character stands in place and dodges when the pointer gets close.

## Run the studio

Use Node.js 22.12 or later and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Use `npm run build` to create a static deployment in `dist/`.

## Create a wallpaper

1. Choose **Add** to create a character. You can also edit the starter character.
2. Upload a front-facing photo or use the default face. The studio detects the face locally and lets you adjust the crop. It maps the crop onto a stylized 3D head. You can customize each character's outfit, skin tone, hair style, and hair color.
3. Use the eye button beside each character to include or hide it. Set the scene and cursor dodge controls, then test them in the live preview.
4. Choose **Export wallpaper** and download the HTML file. The export contains the visible characters and their face textures, scene, and motion settings. It works offline in a WebGL 2 browser.

On Windows, add the exported HTML file to [Lively Wallpaper](https://www.rocksdanister.com/lively/). In Lively's wallpaper settings, enable mouse input so the character receives desktop pointer movement. On other platforms, use the HTML file in a compatible live wallpaper host that forwards pointer input.

The studio stores the character library and photos in your browser's IndexedDB. The source photos stay there. An export embeds the cropped faces of visible characters, so share the file only if you want to share those portraits.

## Credits

The scene uses [Three.js](https://threejs.org/). Portrait framing uses [MediaPipe Face Detector](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector), with the [short-range BlazeFace model](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite). Interface icons come from [Lucide](https://lucide.dev/).
