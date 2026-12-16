// Download links for the BHSSS Exam desktop app (Electron, see electron/). Files live on Lovable CDN.
// Windows and Linux are single direct files (installer / AppImage); Mac stays a zip because .dmg needs macOS to build.
export const DESKTOP_APPS = [
  { os: "windows", label: "Windows (installer)", file: "BHSSS-Exam-Setup.exe", url: "/__l5e/assets-v1/39c14e2b-4faa-4f95-9290-3de67cd4f175/BHSSS-Exam-Setup.exe" },
  { os: "linux", label: "Linux (single file)", file: "BHSSS-Exam.AppImage", url: "/__l5e/assets-v1/77d1e23b-87bf-455d-b488-027acfc0fd80/BHSSS-Exam.AppImage" },
  { os: "mac", label: "Mac (Apple chip)", file: "BHSSS-Exam-Mac-Apple.zip", url: "/__l5e/assets-v1/b9322b25-928e-496c-bec1-6846c28a0ab0/darwin-arm64.zip" },
  { os: "mac", label: "Mac (Intel)", file: "BHSSS-Exam-Mac-Intel.zip", url: "/__l5e/assets-v1/b7aa09dc-e21f-4eb1-9c88-77b1c49a6417/darwin-x64.zip" },
] as const;
