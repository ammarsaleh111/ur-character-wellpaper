# Ur Character · Brick Studio

Turn a photo into a personalized, illustrated 2D brick figure for an interactive desktop wallpaper. The studio reads hair, facial proportions and outfit colors on device using MediaPipe's multiclass person segmentation and face keypoints. A Canvas illustrator draws an original toy head, hairstyle, torso print, articulated arms, claw hands and boots. Each figure has standing and running poses.

Select **Create from a photo** and choose a clear picture of one person. A head-to-toe photo gives the illustrator clothing colors for both the torso and legs. Adjust the hairstyle, outfit, build, glasses and palette to refine the likeness. Keep multiple figures in your library and toggle each eye icon to choose the cast.

Choose from six illustrated worlds, including Orbital Arcade, Cloud Koi and Starlight Express. Move your pointer toward a figure to make it dodge. The live preview and exported wallpaper use the same 2D player.

## Run locally

Install Node.js 22.12 or later. From the repository directory, run:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` for a static production build.

## Use on the desktop

Choose **Export wallpaper → Download HTML**. On Windows, add the HTML file to Lively Wallpaper and enable mouse input. The exported file embeds the selected background and visible figure illustrations, including their run poses. It plays offline.

Photos are analyzed locally. The studio saves illustrations and settings in this browser’s IndexedDB. Older cutout libraries are converted from their saved reference photos. The earlier library record is preserved.

[MediaPipe Image Segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) · [MediaPipe Face Detector](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector)

## Generate a custom pixel-art buddy

**Create from a photo** offers two artists. The on-device illustrator runs with local vision models. The generative artist uses OpenAI image editing to redraw the uploaded person as a new pixel-art brick companion with a standing pose and a two-frame run cycle.

To use the generative artist locally, put the following entry in a file named `.env.local` beside `package.json`, substituting your OpenAI API key.

```dotenv
OPENAI_API_KEY=your-api-key
```

Restart `npm run dev`, open the printed localhost address, then choose **Generative pixel artist → Choose photo for AI artist**. This sends the resized photo to OpenAI and uses your account’s image-generation billing. The local server keeps the API key outside the browser and exported wallpaper. Static deployments support the on-device artist.

Click a buddy to greet it. Playful, calm, and bold personalities react to greetings, chases, and breaks with short speech bubbles. A buddy remembers greetings in local storage, welcomes you back, and lingers longer as you get acquainted. Quiet turns the bubbles off. These event-driven reactions work offline in the exported HTML.
