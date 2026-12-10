# Ur Character · Brick Studio

Turn a photo into a personalized, illustrated 2D brick figure for an interactive desktop wallpaper. The studio reads hair, facial proportions and outfit colors on device using MediaPipe's multiclass person segmentation and face keypoints. A Canvas illustrator draws an original toy head, hairstyle, torso print, articulated arms, claw hands and boots. Each figure has standing and running poses.

Select **Create from a photo** and choose a clear picture of one person. A head-to-toe photo gives the illustrator clothing colors for both the torso and legs. Adjust the hairstyle, outfit, build, glasses and palette to refine the likeness. Keep multiple figures in your library and toggle each eye icon to choose the cast.

Choose from nine illustrated worlds or select **Upload background** to add a JPG, PNG or WebP image. Your background library stays in this browser. New buddies stand near the bottom of the desktop at roughly 13.5% of the scene height. Each buddy has a size slider and an enlarged detail preview.

Buddies start with their feet on the taskbar or Dock and fall back under gravity after a jump. They use walking and running frames, turn toward travel, and squash on landing. Click a buddy to **Jump**, **Double jump**, **Dash**, **Somersault**, **Jet flight**, **Climb**, **Star toss**, or **Power nap**. Climb grabs an icon edge and pulls the buddy onto the top. Flight can aim for an icon before cutting the jets and landing. The studio has skill buttons for the selected buddy. Turn off **Practice skills automatically** for a quieter desktop.

On Windows 11, enable **Climb my desktop icons** and select **Set wallpaper** from the local studio with Lively running. The buddy stands on the top edge of the primary display’s Windows taskbar. A local helper tracks the taskbar and visible Explorer icon rectangles while Lively runs. Move a desktop file, create a folder, or hide the icons and the buddy’s climbing surfaces update automatically. The helper reads positions and sizes only. You can close the studio after applying. After quitting Lively or restarting Windows, open Lively and select **Set wallpaper** again to restart tracking.

The browser preview uses the bottom edge of the preview for standing. The portable Lively ZIP uses the screen’s available desktop area for standing. Live Explorer icon tracking requires the local **Set wallpaper** action. On macOS, allow Finder Automation to track desktop icon positions.

In **Create from a photo → Optional detail photos**, add a face-and-hair close-up and a clothing swatch before choosing the main photo. The close-ups refine colors, hair shape and the fabric print. Both artists accept them.

For photo likeness, the on-device artist samples facial midtones, hair and highlights, sleeve coverage, shirt layers and fabric color placement. Edit the hair, sheen, skin, freckles, sleeves, fabric print and trim in Appearance. The generative artist also accepts optional visual details to preserve.

## Run locally

Install Node.js 22.12 or later. From the repository directory, run:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` for a static production build.

## Use on the desktop

Run the studio on **localhost** and select **Set wallpaper**. The active scene, visible buddies, motion settings and artwork are stored locally for desktop playback.

- **Windows:** Start [Lively Wallpaper](https://www.rocksdanister.com/lively/) and complete its initial setup. The studio writes a native Lively package to the configured library and sends it to Lively's primary display. Enable mouse input in Lively to interact with buddies. Reapplying an identical scene reuses the same package.
- **macOS:** The first apply builds a small AppKit desktop host with the Apple Command Line Tools. If needed, run `xcode-select --install` once and retry. The wallpaper plays on the primary display behind desktop icons. Reapply from the studio to update it. Use the ✦ menu-bar item to stop it. The host runs independently of the studio for the current login session.
- **Hosted preview or another OS:** The studio offers **Save Lively package**. Import the ZIP into Lively on Windows. A hosted preview cannot set the wallpaper of the computer viewing it.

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
