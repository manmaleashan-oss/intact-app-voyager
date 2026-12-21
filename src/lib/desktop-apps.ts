// Download links for the BHSSS Exam desktop app (Electron, see electron/). Files live on Lovable CDN; pointers in src/assets/desktop.
// Windows and Linux are single direct files (installer / AppImage); Mac stays a zip because .dmg needs macOS to build.
export const DESKTOP_APPS = [
  { os: "windows", label: "Windows (installer)", file: "BHSSS-Exam-Setup.exe", url: "/__l5e/assets-v1/229d101b-eaf9-460c-8829-7486509a39d1/BHSSS-Exam-Setup.exe" },
  { os: "linux", label: "Linux (single file)", file: "BHSSS-Exam.AppImage", url: "/__l5e/assets-v1/5cb439c7-b702-463a-8c7a-3bd77a2f4bd9/BHSSS-Exam.AppImage" },
  { os: "mac", label: "Mac (Apple chip)", file: "BHSSS-Exam-Mac-Apple.zip", url: "/__l5e/assets-v1/8bf0671e-e30c-493e-8531-dbb393eb61ac/BHSSS-Exam-Mac-Apple.zip" },
  { os: "mac", label: "Mac (Intel)", file: "BHSSS-Exam-Mac-Intel.zip", url: "/__l5e/assets-v1/8088e7cd-8202-490d-9044-04c2c8d56321/BHSSS-Exam-Mac-Intel.zip" },
] as const;
