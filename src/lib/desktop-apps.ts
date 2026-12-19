// Download links for the BHSSS Exam desktop app (Electron, see electron/). Files live on Lovable CDN; pointers in src/assets/desktop.
// Windows and Linux are single direct files (installer / AppImage); Mac stays a zip because .dmg needs macOS to build.
export const DESKTOP_APPS = [
  { os: "windows", label: "Windows (installer)", file: "BHSSS-Exam-Setup.exe", url: "/__l5e/assets-v1/90623203-36f7-4322-a6a4-87e2eef6cc44/BHSSS-Exam-Setup.exe" },
  { os: "linux", label: "Linux (single file)", file: "BHSSS-Exam.AppImage", url: "/__l5e/assets-v1/4f1ec0cb-d650-439d-9f3a-cc069790dcfc/BHSSS-Exam.AppImage" },
  { os: "mac", label: "Mac (Apple chip)", file: "BHSSS-Exam-Mac-Apple.zip", url: "/__l5e/assets-v1/d1694f4c-068c-4aec-9350-f578cada913b/BHSSS-Exam-Mac-Apple.zip" },
  { os: "mac", label: "Mac (Intel)", file: "BHSSS-Exam-Mac-Intel.zip", url: "/__l5e/assets-v1/cadb799f-8303-470c-b806-821ae1c733f6/BHSSS-Exam-Mac-Intel.zip" },
] as const;
