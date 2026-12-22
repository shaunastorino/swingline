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

## Swing checks

Choose the camera angle you filmed from. For face-on video, confirm **Target in the video** under **Swing checks**. Use the two time buttons in a check to compare the actual frames. A **Possible** flag includes a rehearsal to try after you verify the movement. **Unclear** means the app could not assess that check. **No flag** only means the check did not trigger.

| View | What Swingline looks for |
| --- | --- |
| Face-on | Upper body drift, backswing sway, target-side lean at the top, hip slide and casting |
| Down the line | Early extension, loss of posture and an over-the-top move |

Body checks compare two adjacent samples at each end of the movement. Lateral distances here use the ankle midpoint as a reference, so they can differ from the screen distances in **Movement**. Percentages use nose-to-ankle height at setup. Use a fixed camera and include your feet.

The following thresholds are experimental practice guides. They have not been validated as coaching standards.

- **Upper body drift** requires the nose and shoulder center to travel in the same direction by more than 6% and 3% respectively. **Backswing sway** requires hip movement of more than 6% away from the target.
- **Target-side lean** requires over 10° of projected torso tilt toward the target and a change of over 10° since address. **Hip slide** requires a shift toward the target of over 10% from address and over 6% from the top.
- **Early extension** requires more than 6% hip movement toward the ball together with over 5° of straightening. **Loss of posture** checks for more than 10° of change in forward bend.
- **Casting** checks for a projected hinge decrease of over 35° with less than 45° remaining halfway down. **Over the top** requires the shaft to steepen by over 8° and its midpoint to move over 6% toward the ball at similar hand heights.

Changing the target, editing the club or moving a key position updates the checks. Save the swing to keep your edits.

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
