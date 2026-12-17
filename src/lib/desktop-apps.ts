// Download links for the BHSSS Exam desktop app (Electron, see electron/). Files live on Lovable CDN; pointers in src/assets/desktop.
// Windows and Linux are single direct files (installer / AppImage); Mac stays a zip because .dmg needs macOS to build.
export const DESKTOP_APPS = [
  { os: "windows", label: "Windows (installer)", file: "BHSSS-Exam-Setup.exe", url: "/__l5e/assets-v1/02c61660-1234-499b-8da2-f5d8639dac0c/BHSSS-Exam-Setup.exe" },
  { os: "linux", label: "Linux (single file)", file: "BHSSS-Exam.AppImage", url: "/__l5e/assets-v1/03839420-20f1-4e64-85d4-a1c61b563e8c/BHSSS-Exam.AppImage" },
  { os: "mac", label: "Mac (Apple chip)", file: "BHSSS-Exam-Mac-Apple.zip", url: "/__l5e/assets-v1/d3d30f02-11e8-4f30-a8b4-5e92d6f7f4c2/BHSSS-Exam-Mac-Apple.zip" },
  { os: "mac", label: "Mac (Intel)", file: "BHSSS-Exam-Mac-Intel.zip", url: "/__l5e/assets-v1/d1bc8d8a-6094-4410-8417-3331b908226e/BHSSS-Exam-Mac-Intel.zip" },
] as const;
