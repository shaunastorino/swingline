# Swingline

**[Open Swingline](https://shaunastorino.github.io/swingline/)** · No installation or account required.

Review a golf swing frame by frame in your browser. Compare the cyan backswing path with the gold downswing path, check the estimated impact frame, and see how your body and club move together.

## Try it

The app opens with a sample swing and manually reviewed club markers. To see how automatic tracking handles the same clip, choose **Upload swing → Try with the sample video**.

## Analyze your own swing

1. Keep the camera steady at hand height. Fit your entire body, the ball, and the club's full arc in the frame.
2. Select **Upload swing** and choose an MP4, MOV, or WebM video your browser can play.
3. Select **0.6–12 seconds** covering one swing from setup through follow-through. Choose the club and camera angle, then select **Analyze swing**.
4. Check **Key positions** before interpreting the numbers. Use **View impact** to inspect contact. If the timing is off, use **Edit markers** to move the marker to the correct frame.

| Camera angle | Where to put the camera | What to review |
| --- | --- | --- |
| Face-on | Facing your chest, perpendicular to the target line | Lateral movement, shaft lean, wrist hinge, and possible early release (casting) |
| Down the line | Behind your hands, looking parallel to the target line | Shaft inclination, backswing and downswing paths, and a possible over-the-top move |

For face-on video, set **Target in the video** to the direction of the shot on screen. It defaults to **Screen right**.

## Check the tracking

Open **Club tracking → Plane and release analysis** to compare shaft angles. If the line misses the club, pause on that frame and choose **Edit club**. Tap the grip between your hands, then the point where the shaft meets the clubhead. Select **Apply**. Use **Hide frame** when the club is obscured or **Reset frame** to undo a correction.

The tracked frame count shows how often the app found a club candidate. A high count can still include mistakes, especially with motion blur or a busy background. Swingline leaves some readings blank when it cannot identify contact or the shaft reliably.

Measurements are 2D estimates from one camera. Swing plane uses the shaft angle visible on screen. Swingline does not measure clubface orientation or reconstruct a 3D club path. Treat swing fault flags as prompts to review the footage. Slow-motion exports can change reported times because the app uses the video's playback timeline.

## Save and share

- **Save swing** keeps the video and analysis in this browser on this device. Clearing site data can erase saved swings.
- **Print or save report** opens the print dialog, where you can save a PDF if your device supports it.
- Share **https://shaunastorino.github.io/swingline/** to let anyone try the app. The link opens the sample swing. Your videos and saved swings stay private to your browser.

## Run locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The app loads its [MediaPipe pose model and runtime](vendor/LICENSE.txt) locally. No build step is required.

Run the tests with Node.js and FFmpeg installed.

```sh
node --test
```
