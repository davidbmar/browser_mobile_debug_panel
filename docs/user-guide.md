# Debug Report — User Guide

## What is a Debug Report?

A debug report captures your device info, app state, and recent activity to help developers fix bugs. When something goes wrong, sending a report gives the development team the exact information they need — without you having to explain technical details.

## How to Send a Report

1. **Find the button** — Look for the "Send Debug Report" button. In most apps, it's located in the debug or info panel (often accessible via an "i" or gear icon in the header).

2. **Tap the button** — One tap is all it takes.

3. **Wait for confirmation** — The button will change through three stages:
   - "Collecting..." — gathering device info and app state
   - "Uploading..." — sending the report to the server
   - "Sent!" — the report was uploaded successfully

4. **Note the timing** — If support asks, mention when you sent the report (approximate time) and which device you used. This helps the team find your specific report.

## What Gets Sent

| Data | Description |
|------|-------------|
| Device type | iPhone, Android, or Desktop |
| Screen size | Resolution and viewport dimensions |
| Browser capabilities | WebGPU, speech recognition, audio support |
| Recent console messages | The last 200 log messages from the app |
| Current app state | What the app was doing when you sent the report |

### What is NOT sent

- No personal data
- No passwords or credentials
- No location data
- No cookies or browsing history
- No photos, contacts, or files

## Where It Goes

Reports are uploaded to a **private** cloud storage bucket (Amazon S3). Only the development team can access them.

Each report is named with:
- The date and time
- Your device type (iOS, Android, Desktop)
- A random ID

Reports are **automatically deleted after 30 days**.

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Upload failed" | Check your internet connection and try again |
| Button not visible | Toggle the Info (i) or debug icon in the app header |
| Button stuck on "Uploading" | Poor connection — wait a moment, then try again |
| Repeated failures | The backend may not be deployed yet — contact the developer |

## Privacy

- Reports **auto-delete after 30 days**
- **No cookies or tracking** are used
- Upload requires **explicit user action** — there is no automatic telemetry
- You are always in control of when a report is sent
- Reports contain only technical diagnostic data, never personal information
