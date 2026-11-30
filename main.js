const { app, BrowserWindow, ipcMain, Notification, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const http = require("http");
const crypto = require("crypto");
const { execFile } = require("child_process");
const os = require("os");
const path = require("path");

let mainWindow;
let previousCpu = null;
let spotifyTokens = null;
let spotifyClientId = "";
let spotifyServer = null;
let spotifyVerifier = "";
let spotifyState = "";
const SPOTIFY_REDIRECT = "http://127.0.0.1:43821/callback";
const UPDATE_FEED_URL = process.env.NEXUS_UPDATE_FEED_URL || "";
const GITHUB_UPDATE_CONFIG = { provider: "github", owner: "KingButterThe3rd", repo: "nexus-dash", releaseType: "release" };
let updateConfigured = false;

function randomString(bytes = 48) { return crypto.randomBytes(bytes).toString("base64url"); }
async function refreshSpotifyToken() {
  if (!spotifyTokens?.refresh_token || !spotifyClientId) return null;
  const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: spotifyTokens.refresh_token, client_id: spotifyClientId });
  const response = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || "Spotify token refresh failed");
  spotifyTokens = { ...spotifyTokens, ...data, refresh_token: data.refresh_token || spotifyTokens.refresh_token, expires_at: Date.now() + data.expires_in * 1000 };
  return spotifyTokens.access_token;
}
async function getSpotifyToken() {
  if (!spotifyTokens) return null;
  if (Date.now() > spotifyTokens.expires_at - 60000) await refreshSpotifyToken();
  return spotifyTokens.access_token;
}


function cpuSnapshot() {
  const cpus = os.cpus();
  let idle = 0, total = 0;
  for (const cpu of cpus) {
    for (const value of Object.values(cpu.times)) total += value;
    idle += cpu.times.idle;
  }
  return { idle, total };
}

function getCpuPercent() {
  const current = cpuSnapshot();
  if (!previousCpu) {
    previousCpu = current;
    return 0;
  }
  const idle = current.idle - previousCpu.idle;
  const total = current.total - previousCpu.total;
  previousCpu = current;
  return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: "#070b16",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile("index.html");
}

function sendUpdateStatus(status, detail = "") {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("updates:status", { status, detail });
}
function compareVersions(left, right) {
  const a = String(left || "0").replace(/^v/i, "").split(".").map(Number);
  const b = String(right || "0").replace(/^v/i, "").split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    const leftPart = Number.isFinite(a[index]) ? a[index] : 0;
    const rightPart = Number.isFinite(b[index]) ? b[index] : 0;
    if (leftPart !== rightPart) return leftPart > rightPart ? 1 : -1;
  }
  return 0;
}
function setupUpdater() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.setFeedURL(UPDATE_FEED_URL ? { provider: "generic", url: UPDATE_FEED_URL } : GITHUB_UPDATE_CONFIG);
  updateConfigured = true;
  autoUpdater.on("checking-for-update", () => sendUpdateStatus("checking"));
  autoUpdater.on("update-available", info => sendUpdateStatus("available", info.version));
  autoUpdater.on("update-not-available", info => sendUpdateStatus("current", info.version));
  autoUpdater.on("download-progress", progress => sendUpdateStatus("downloading", `${Math.round(progress.percent)}%`));
  autoUpdater.on("update-downloaded", info => sendUpdateStatus("downloaded", info.version));
  autoUpdater.on("error", error => sendUpdateStatus("error", error.message));
  setTimeout(() => autoUpdater.checkForUpdates().catch(error => sendUpdateStatus("error", error.message)), 5000);
}

app.whenReady().then(() => {
  // Geolocation is only requested after the user presses SHARE LOCATION.
  const { session } = require("electron");
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === "geolocation");
  });
  createWindow();
  setupUpdater();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

ipcMain.handle("app:version", () => app.getVersion());
ipcMain.handle("updates:check", async () => {
  if (!updateConfigured) return { configured: false, status: "unconfigured" };
  try {
    const result = await autoUpdater.checkForUpdates();
    const currentVersion = app.getVersion();
    const latestVersion = result?.updateInfo?.version || currentVersion;
    const status = compareVersions(latestVersion, currentVersion) > 0 ? "available" : "current";
    return { configured: true, status, currentVersion, version: latestVersion };
  } catch (error) { return { configured: true, status: "error", message: error.message }; }
});
ipcMain.handle("updates:download", async () => { if (updateConfigured) await autoUpdater.downloadUpdate(); return updateConfigured; });
ipcMain.handle("updates:install", () => { if (updateConfigured) autoUpdater.quitAndInstall(); return updateConfigured; });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("system:stats", () => ({
  cpu: getCpuPercent(),
  memoryUsed: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024 * 10) / 10,
  memoryTotal: Math.round(os.totalmem() / 1024 / 1024 / 1024 * 10) / 10,
  platform: `${os.type()} ${os.release()}`,
  hostname: os.hostname(),
  uptimeHours: Math.floor(os.uptime() / 3600)
}));

ipcMain.handle("app:open", async (_event, target) => {
  const allowed = {
    steam: "steam://open/main",
    roblox: "https://www.roblox.com",
    discord: "https://discord.com/app",
    youtube: "https://www.youtube.com",
    twitch: "https://www.twitch.tv",
    epic: "com.epicgames.launcher://"
  };
  if (target === "explorer") {
    await shell.openPath("C:\\");
    return true;
  }
  if (target === "roblox") {
    const checks = ["HKCU\\Software\\Classes\\roblox-player", "HKCR\\roblox-player", "HKLM\\Software\\Classes\\roblox-player"];
    let installed = false;
    for (const key of checks) {
      try { await new Promise((resolve, reject) => execFile("reg", ["query", key], error => error ? reject(error) : resolve())); installed = true; break; } catch {}
    }
    if (installed) { await shell.openExternal("roblox://"); return { opened: true, installed: true }; }
    await shell.openExternal("https://www.roblox.com/download");
    return { opened: true, installed: false };
  }
  if (allowed[target]) {
    await shell.openExternal(allowed[target]);
    return true;
  }
  return false;
});

ipcMain.handle("media:open", async (_event, value) => {
  let url;
  try { url = new URL(String(value)); } catch { return false; }
  const allowedHosts = ["youtube.com", "www.youtube.com", "youtu.be", "tiktok.com", "www.tiktok.com", "vm.tiktok.com", "open.spotify.com", "spotify.com"];
  if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname.toLowerCase())) return false;
  await shell.openExternal(url.toString());
  return true;
});

ipcMain.handle("discord:open", async () => {
  await shell.openExternal("https://discord.gg/AdW2jfuNy");
  return true;
});

ipcMain.handle("notification:show", (_event, message) => {
  if (Notification.isSupported()) {
    new Notification({ title: "NEXUS DASH", body: String(message || "Dashboard notification") }).show();
    return true;
  }
  return false;
});

ipcMain.handle("window:exit-fullscreen", () => {
  if (mainWindow) mainWindow.setFullScreen(false);
});


// Windows startup preference, controlled by the Settings screen.
ipcMain.handle("startup:get", () => {
  if (process.platform !== "win32") return { supported: false, enabled: false };
  return { supported: true, enabled: app.getLoginItemSettings().openAtLogin };
});

ipcMain.handle("startup:set", (_event, enabled) => {
  if (process.platform !== "win32") return { supported: false, enabled: false };
  const openAtLogin = enabled === true;
  app.setLoginItemSettings({
    openAtLogin,
    path: process.execPath,
    args: app.isPackaged ? [] : [app.getAppPath()]
  });
  return { supported: true, enabled: app.getLoginItemSettings().openAtLogin };
});


ipcMain.handle("spotify:open", async () => {
  await shell.openExternal("https://open.spotify.com/");
  return true;
});


// Spotify Authorization Code with PKCE. Tokens remain in memory and are refreshed while the app is open.
ipcMain.handle("spotify:connect", async (_event, clientId) => {
  if (typeof clientId !== "string" || !/^[A-Za-z0-9]+$/.test(clientId.trim())) throw new Error("Enter your Spotify Client ID first.");
  spotifyClientId = clientId.trim();
  spotifyVerifier = randomString(64);
  spotifyState = randomString(18);
  const challenge = crypto.createHash("sha256").update(spotifyVerifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: spotifyClientId, response_type: "code", redirect_uri: SPOTIFY_REDIRECT,
    code_challenge_method: "S256", code_challenge: challenge, state: spotifyState,
    scope: "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing"
  });
  if (spotifyServer) { try { spotifyServer.close(); } catch {} }
  spotifyServer = http.createServer(async (req, res) => {
    const url = new URL(req.url, SPOTIFY_REDIRECT);
    if (url.pathname !== "/callback") { res.writeHead(404).end(); return; }
    if (url.searchParams.get("state") !== spotifyState) { res.writeHead(400).end("Spotify sign-in state did not match. Close this tab and try again."); return; }
    const code = url.searchParams.get("code");
    if (!code) { res.writeHead(400).end("Spotify sign-in was cancelled. You can close this tab."); return; }
    try {
      const body = new URLSearchParams({ client_id: spotifyClientId, grant_type: "authorization_code", code, redirect_uri: SPOTIFY_REDIRECT, code_verifier: spotifyVerifier });
      const response = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error_description || data.error || "Spotify token exchange failed");
      spotifyTokens = { ...data, expires_at: Date.now() + data.expires_in * 1000 };
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<html><body style='font:16px Arial;background:#101820;color:white;padding:40px'><h2>Spotify connected</h2><p>You can close this tab and return to NEXUS DASH.</p></body></html>");
    } catch (error) {
      res.writeHead(500, { "Content-Type": "text/plain" }).end("Spotify connection failed: " + error.message);
    } finally { setTimeout(() => { try { spotifyServer?.close(); } catch {} }, 500); }
  });
  await new Promise((resolve, reject) => { spotifyServer.once("error", reject); spotifyServer.listen(43821, "127.0.0.1", resolve); });
  await shell.openExternal("https://accounts.spotify.com/authorize?" + params.toString());
  return { started: true, redirectUri: SPOTIFY_REDIRECT };
});
ipcMain.handle("spotify:token", async () => ({ accessToken: await getSpotifyToken(), connected: !!spotifyTokens }));
ipcMain.handle("spotify:disconnect", () => { spotifyTokens = null; spotifyClientId = ""; return true; });
