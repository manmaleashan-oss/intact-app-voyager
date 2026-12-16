// App-level controls only: OS-reserved shortcuts cannot be guaranteed on unmanaged PCs.
const BLOCKED_GLOBAL = ["Escape", ...Array.from({length:12},(_,i)=>`F${i+1}`), "Alt+Escape", "Control+Escape", "Control+Shift+Escape", "Alt+Tab", "Alt+F4", "CommandOrControl+Tab", "Super", "PrintScreen", "CommandOrControl+Shift+3", "CommandOrControl+Shift+4", "CommandOrControl+Shift+5", "Command+H", "Command+M", "Command+Q", "CommandOrControl+W"];
function blockedInput(i, locked) {
  const k = (i.key || "").toLowerCase(), mod = Boolean(i.control || i.meta);
  if (k === "f12" || (mod && i.shift && ["i","j","c"].includes(k)) || (mod && k === "u")) return true;
  return Boolean(locked && (i.alt || i.meta || /^f(?:[1-9]|1[0-2])$/.test(k) || k === "escape" || (mod && ["escape","w","q","r","n","t","tab","p","s"].includes(k))));
}
function trustedUrl(url, origin) { try { return new URL(url).origin === origin; } catch { return false; } }
module.exports = { BLOCKED_GLOBAL, blockedInput, trustedUrl };
