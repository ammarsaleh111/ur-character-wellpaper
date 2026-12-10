# Ur Character · Space Studio

Build a 2D live desktop wallpaper from your own body images. Upload a head-to-toe photo to extract your silhouette, clothing and pose. Transparent PNG cutouts work directly. Choose natural, outlined sticker or pixel art rendering, adjust size, and mirror each character. Use the eye buttons to choose the cast.

Choose from three original illustrated space backgrounds. Characters stand still until your cursor approaches, dodge independently, and return to their positions. The editor and exported wallpaper share a Canvas 2D player.

## Run locally

Install Node.js 22.12 or later, then run these commands in the repository.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` for a static production build.

## Use on the desktop

Choose **Export wallpaper → Download HTML**. On Windows, add the HTML file to Lively Wallpaper and enable mouse input. The exported file embeds the selected background and visible sprites and works offline.

The studio processes photos on device using MediaPipe Image Segmenter with Google's selfie multiclass model. The character library is saved in this browser's IndexedDB. When a cutout needs adjustment, select **Use original image** or replace it with a transparent PNG.

[MediaPipe Image Segmenter models](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter#models)
