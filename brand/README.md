# Ignite Lab brand: "Spark Bot" logo

A friendly robot head whose antenna tip is an orange spark: robotics and coding (the bot) plus the "ignite" moment (the spark).

## Colours

| Name | Hex | Use |
|---|---|---|
| Ignite orange | `#FF6B2B` | The spark, "LAB" in the wordmark, buttons (same as `--accent` in the app) |
| Orange, darker | `#E85D1A` | Hover and gradients |
| Ink (on light) | `#18181B` | Robot and "IGNITE" on light backgrounds |
| Ink (on dark) | `#FAFAFA` | Robot and "IGNITE" on dark backgrounds |
| Light background | `#FAFAFA` | App light theme |
| Dark background | `#09090B` | App dark theme, app-icon tile |

The spark is always orange. The robot and "IGNITE" use dark ink on light backgrounds and light ink on dark ones. Keep clear space around the logo of at least the robot's eye-to-eye width, and don't show the mark smaller than 16 px.

## Files

`logo/` (still logo)
- `ignite-lab-mark-on-light.svg` / `-on-dark.svg`: the robot mark only. There are also 1024 px PNGs.
- `ignite-lab-mark-orange.svg`: one-colour orange mark (stickers, merchandise).
- `ignite-lab-logo-on-light.svg` / `-on-dark.svg`: mark and "IGNITE LAB" side by side. There are also 2000 px PNGs.
- `ignite-lab-stacked-on-light.svg` / `-on-dark.svg`: mark above the name (posters, video end cards).
- `ignite-lab-app-icon.svg` / `-1024.png`: square app icon (dark tile).

The name is drawn as shapes in the SVGs, so no font is needed.

`video/` (animated logo, about 2 s of animation, then the finished logo held until 3.2 s, at 60 fps)
- `ignite-lab-intro-alpha-white.mov` / `-black.mov`: ProRes 4444 with a transparent background, 1080 × 1080. Best for Premiere, Final Cut, DaVinci and After Effects. Use **white** over dark footage and **black** over light footage.
- `ignite-lab-intro-alpha-white.webm` / `-black.webm`: the same with transparency as small VP9 WebM files, for the web, CapCut and OBS.
- `ignite-lab-intro-dark-1080p.mp4` / `-light-1080p.mp4`: 1920 × 1080 on a solid background. These play anywhere.
- `ignite-lab-loading-loop-alpha-white.webm`: the 1.8 s loading loop (mark only, 512 × 512, transparent). It repeats seamlessly.
- `ignite-lab-intro-on-dark.json` / `-on-light.json`: Lottie files (mark only, 512 × 512) for apps and websites that play Lottie. These were written by hand to the Lottie format and have **not been tested in a Lottie player yet**. Before relying on them, drop one into a Lottie preview (for example LottieFiles).

`animation.html` plays the animation in any browser. Add `?ink=white`, `?bg=dark|light|transparent`, `?mode=loop` or `?lockup=0` to the address to try the variants.

## In the website and app

- `src/components/brand/LogoMark.jsx`: the mark as a React component (`motion="none" | "intro" | "loop" | "loader"`). It takes the theme's text colour.
- `src/components/brand/LogoLoader.jsx`: the shared loading screen (`variant="page" | "section" | "overlay"`), used for app start, sign-in checks, the robot lab, plans and prices, the project editor, live classes and the Learning Engine.
- `index.html` shows the same animated logo before the app's code has loaded.
- All animation stops for visitors who have "reduce motion" turned on. They see the still logo instead.
- Icons: `public/favicon.svg` (follows the browser's light/dark setting), `public/favicon.ico`, and `public/icons/` (192/512 px, maskable versions for Android, and `apple-touch-icon.png`), all listed in `public/manifest.json`.
- The Learning Engine repo has a copy of the loader (`learning-engine/src/components/LogoLoader.jsx` and `logo.css`). Keep it in step with the app's copy.

## Changing the logo

The shapes live in one place: `src/components/brand/logoParts.js`. The animation timing is in `src/components/brand/logo.css`. After a change, run:

```
node scripts/build-brand.mjs      # SVGs, PNG icons and videos (needs Chrome or Edge, and ffmpeg for the videos)
node scripts/build-lottie.mjs     # Lottie files
```

If ffmpeg isn't on the PATH, set `FFMPEG=path\to\ffmpeg.exe` first. It needs the libvpx-vp9, prores_ks and libx264 encoders. The `index.html` first-paint logo and the Learning Engine copy are written out by hand, so update those too.
