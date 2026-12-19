// BHSSS desktop exam kiosk. No passwords or backend secrets ship in this application.
const { app, BrowserWindow, ipcMain, shell, globalShortcut, net } = require("electron");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { BLOCKED_GLOBAL, blockedInput, trustedUrl } = require("./kiosk-policy.cjs");
const PORTAL = "https://intact-app-voyager.lovable.app/student";
const ORIGIN = new URL(PORTAL).origin;
const VERSION = "1.4";
const ICON = path.join(__dirname, "icon.png");
let win, splash, locked = false;
const challenge = randomBytes(32).toString("hex");
const trustedSender = e => e.sender === win?.webContents && e.senderFrame === win?.webContents.mainFrame && trustedUrl(e.senderFrame?.url, ORIGIN);
function setLocked(on) {
  if (!win || locked === on) return;
  locked = on;
  win.setKiosk(on); win.setFullScreen(on);
  win.setAlwaysOnTop(on, "screen-saver");
  try { win.setVisibleOnAllWorkspaces(on, { visibleOnFullScreen: on }); } catch {}
  win.setClosable(!on); win.setMinimizable(!on); win.setResizable(!on);
  if (on) {
    for (const k of BLOCKED_GLOBAL) { try { globalShortcut.register(k, () => {}); } catch {} }
    win.focus();
  } else globalShortcut.unregisterAll();
}
function showPortal() { if (!win || win.isDestroyed()) return; win.show(); if (splash && !splash.isDestroyed()) splash.close(); }
function createWindow() {
  splash = new BrowserWindow({ icon: ICON, width: 480, height: 320, resizable: false, autoHideMenuBar: true, title: "Starting BHSSS Exam", backgroundColor: "#0c1222", webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: false } });
  splash.removeMenu(); splash.loadFile(path.join(__dirname, "splash.html"));
  win = new BrowserWindow({ icon: ICON, show: false, width: 1280, height: 820, autoHideMenuBar: true, title: "BHSSS Exam", backgroundColor: "#0c1222", webPreferences: { preload: path.join(__dirname,"preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: false, spellcheck: false } });
  splash.on("closed", () => { if (win && !win.isDestroyed() && !win.isVisible()) app.quit(); });
  win.removeMenu(); win.setContentProtection(true);
  const ua = win.webContents.getUserAgent().replace(/Electron\/\S+\s?/, "");
  win.webContents.setUserAgent(`${ua} BHSSSExamApp/${VERSION} BHSSSDesktop`);
  win.webContents.on("before-input-event", (e,i) => { if (blockedInput(i,locked)) e.preventDefault(); });
  win.on("close", e => { if (locked) e.preventDefault(); });
  win.on("leave-full-screen", () => { if (locked) { win.setKiosk(true); win.setFullScreen(true); } });
  win.on("minimize", () => { if (locked) win.restore(); });
  win.on("blur", () => { if (locked) setTimeout(() => { if (win && !win.isDestroyed()) { win.show(); win.focus(); } },150); });
  win.webContents.on("will-navigate", (e,url) => { if (!trustedUrl(url,ORIGIN)) { e.preventDefault(); if (!locked && /^https?:/.test(url)) shell.openExternal(url); } });
  win.webContents.on("will-redirect", (e,url) => { if (!trustedUrl(url,ORIGIN)) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({url}) => { if (!locked && /^https?:/.test(url)) shell.openExternal(url); return {action:"deny"}; });
  win.webContents.on("did-finish-load", showPortal);
  win.webContents.on("did-fail-load", (_e,code,_d,_url,main) => {
    if (!main || code === -3) return;
    win.loadURL("data:text/html," + encodeURIComponent(`<body style="background:#0c1222;color:#f1f5f9;font-family:sans-serif;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>Could not reach the exam portal</h2><p>Check your internet connection, then try again.</p><button onclick="location.href='${PORTAL}'">Try again</button></div></body>`));
    showPortal();
  });
  win.webContents.session.setPermissionRequestHandler((wc,perm,cb) => cb(wc === win.webContents && trustedUrl(wc.getURL(),ORIGIN) && ["fullscreen","media"].includes(perm)));
  win.loadURL(PORTAL).catch(() => {});
}
ipcMain.on("bh-lock", e => { if (trustedSender(e)) setLocked(true); });
ipcMain.on("bh-unlock", e => { if (trustedSender(e)) setLocked(false); });
ipcMain.on("bh-open", (e,u) => { if (trustedSender(e) && !locked && typeof u === "string" && /^https?:/.test(u)) shell.openExternal(u); });
ipcMain.handle("bh-controller-info", e => { if (!trustedSender(e)) throw new Error("Untrusted caller."); return { challenge, os: process.platform, version: VERSION, locked }; });
ipcMain.handle("bh-exit-grant", async (e,grant) => {
  if (!trustedSender(e) || typeof grant !== "string" || grant.length > 1500) return false;
  try {
    const response = await net.fetch(`${ORIGIN}/api/public/kiosk/verify-exit`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({grant,challenge}),redirect:"error",signal:AbortSignal.timeout(10_000)});
    if (!response.ok || (await response.json()).ok !== true) return false;
    setLocked(false); app.quit(); return true;
  } catch { return false; }
});
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on("second-instance", () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => globalShortcut.unregisterAll());
app.whenReady().then(createWindow);
