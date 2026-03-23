# Sports Performance Analyzer

## Current State
- 5-page app: Home, Measure, Leaderboard, History, Profile
- MeasureEvent component uses live camera + TensorFlow.js MoveNet pose detection
- Results saved to localStorage and shown on leaderboard/history
- Smooth page transitions, minimalistic UI

## Requested Changes (Diff)

### Add
- Video upload mode on the Measure page: user can pick a video from device library OR record a new video within the app
- A VideoAnalyzer component that processes uploaded/recorded video using TF.js MoveNet frame-by-frame
- Processing progress screen with percentage feedback
- Automatic save of results to history and leaderboard after processing
- Support for all 4 events: High Jump, Sprint, Reaction Time, Broad Jump

### Modify
- MeasureEvent page: add two buttons below the existing "Start" live camera button — "Upload Video" and "Record Video" — to enter video analysis mode
- After video analysis completes, auto-save and show result summary (same result screen, but with auto-saved state)

### Remove
- Nothing removed

## Implementation Plan
1. Create `VideoAnalyzer` component that:
   - Accepts a video File or Blob + eventType
   - Renders a hidden <video> element to seek through frames
   - Loads TF.js MoveNet and runs pose detection on each frame
   - Shows a progress bar (frames processed / total)
   - Computes measurement per event using same logic as live camera
   - Returns result via onComplete callback, then auto-saves
2. Modify `MeasureEvent` to add mode selection: Live Camera | Upload Video | Record Video
   - Upload: file input (accept video/*)
   - Record: MediaRecorder via getUserMedia, stop recording to get Blob
3. After VideoAnalyzer completes, call addRecord automatically, show result screen with "Saved" state
