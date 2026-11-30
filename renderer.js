const $ = (id) => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
function updateClock() {
  const now = new Date();
  $("clock").textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  $("date").textContent = now.toLocaleDateString(undefined, { weekday:"long", month:"long", day:"numeric", year:"numeric" });
}
updateClock(); setInterval(updateClock, 1000);

async function updateStats() {
  try {
    const s = await window.nexus.getStats();
    $("cpuValue").textContent = `${s.cpu}%`;
    $("cpuBar").style.width = `${s.cpu}%`;
    $("ramValue").textContent = `${s.memoryUsed} / ${s.memoryTotal} GB`;
    $("ramBar").style.width = `${Math.min(100, s.memoryUsed / s.memoryTotal * 100)}%`;
    $("deviceName").textContent = s.hostname;
    $("uptime").textContent = `${s.uptimeHours} HRS`;
  } catch (e) { $("pcStatus").textContent = "UNAVAILABLE"; }
}
updateStats(); setInterval(updateStats, 2500);

const weatherCodes = {0:["Clear sky","☀"],1:["Mostly clear","🌤"],2:["Partly cloudy","⛅"],3:["Overcast","☁"],45:["Fog","🌫"],48:["Fog","🌫"],51:["Light drizzle","🌦"],61:["Rain","🌧"],63:["Rain","🌧"],65:["Heavy rain","🌧"],71:["Snow","❄"],80:["Showers","🌦"],95:["Thunderstorm","⛈"]};
const savedLocation = () => { try { return JSON.parse(localStorage.getItem("nexus-weather-location") || "null"); } catch { return null; } };
async function loadWeather(coords = savedLocation()) {
  if (!coords) {
    $("weatherStatus").textContent = "LOCATION OFF";
    $("weatherDescription").textContent = "Share your location to see local weather";
    $("weatherLocation").textContent = "Location not shared";
    $("weatherExtra").textContent = "--";
    return;
  }
  $("weatherStatus").textContent = "LOADING";
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(coords.latitude)}&longitude=${encodeURIComponent(coords.longitude)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Weather service unavailable");
    const data = await response.json();
    const c = data.current, desc = weatherCodes[c.weather_code] || ["Current conditions","🌡"];
    $("temperature").textContent = `${Math.round(c.temperature_2m)}°`;
    $("weatherDescription").textContent = desc[0];
    $("weatherIcon").textContent = desc[1];
    $("weatherLocation").textContent = "Your shared location";
    $("weatherExtra").textContent = `FEELS ${Math.round(c.apparent_temperature)}° · ${Math.round(c.wind_speed_10m)} MPH`;
    $("weatherStatus").textContent = "LIVE";
    $("stopLocation").hidden = false;
  } catch (e) {
    $("weatherStatus").textContent = "OFFLINE";
    $("weatherDescription").textContent = "Could not load weather. Check your internet connection.";
    $("weatherLocation").textContent = "Location saved on this PC";
  }
}
function shareLocation() {
  if (!navigator.geolocation) {
    $("weatherDescription").textContent = "Location services are not supported on this PC.";
    return;
  }
  $("weatherStatus").textContent = "REQUESTING";
  $("weatherDescription").textContent = "Waiting for location permission...";
  navigator.geolocation.getCurrentPosition(position => {
    const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    localStorage.setItem("nexus-weather-location", JSON.stringify(coords));
    loadWeather(coords);
  }, error => {
    $("weatherStatus").textContent = "NO PERMISSION";
    $("weatherDescription").textContent = error.code === 1 ? "Allow location access in the permission prompt, then try again." : "Could not get your location. Check Windows Location Services.";
    $("weatherLocation").textContent = "Location not shared";
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
}
$("shareLocation").addEventListener("click", shareLocation);
$("weatherRefresh").addEventListener("click", () => loadWeather());
$("stopLocation").addEventListener("click", () => {
  localStorage.removeItem("nexus-weather-location");
  $("stopLocation").hidden = true;
  $("temperature").textContent = "--°";
  $("weatherIcon").textContent = "☁";
  loadWeather(null);
});
loadWeather();

let viewDate = new Date(), selectedDate = new Date();
const events = JSON.parse(localStorage.getItem("nexus-events") || "{}");
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
function renderCalendar() {
  const year = viewDate.getFullYear(), month = viewDate.getMonth();
  $("monthLabel").textContent = viewDate.toLocaleDateString(undefined,{month:"long",year:"numeric"}).toUpperCase();
  const first = new Date(year,month,1).getDay(), days = new Date(year,month+1,0).getDate();
  const grid = $("calendarGrid"); grid.innerHTML = "";
  ["S","M","T","W","T","F","S"].forEach(x => { const e=document.createElement("div");e.className="cal-cell weekday";e.textContent=x;grid.append(e); });
  for(let i=0;i<first;i++){const e=document.createElement("div");e.className="cal-cell";grid.append(e);}
  for(let d=1;d<=days;d++){
    const date=new Date(year,month,d), key=dateKey(date), e=document.createElement("button");
    e.className="cal-cell";e.textContent=d;
    if(key===dateKey(new Date()))e.classList.add("today");
    if(key===dateKey(selectedDate))e.classList.add("selected");
    if(events[key]?.length)e.classList.add("has-reminder");
    e.addEventListener("click",()=>{selectedDate=date;renderCalendar();renderEvents();});
    grid.append(e);
  }
  renderEvents();
}
function renderEvents(){
  const list=events[dateKey(selectedDate)]||[];
  $("eventList").textContent=list.length?list.map(x=>"• "+x).join("   "):"No events for this day.";
}
$("prevMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()-1);renderCalendar();};
$("nextMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()+1);renderCalendar();};
$("addEvent").onclick=()=>{
  const value=$("eventInput").value.trim();if(!value)return;
  const key=dateKey(selectedDate);events[key]=events[key]||[];events[key].push(value);
  localStorage.setItem("nexus-events",JSON.stringify(events));$("eventInput").value="";renderCalendar();updateTodayBriefing();
};
renderCalendar();

// Tab navigation keeps the dashboard, reminders, and app history in one window.
function switchTab(tab) {
  document.querySelectorAll(".tab-button").forEach(item => item.classList.toggle("active", item.dataset.tab === tab));
  document.querySelectorAll("[data-view]").forEach(view => view.classList.toggle("active", view.dataset.view === tab));
  if (tab === "apps") renderRecentApps();
}

document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => switchTab(button.dataset.tab)));
document.querySelectorAll("[data-open-tab]").forEach(card => card.addEventListener("click", () => {
  switchTab(card.dataset.openTab);
}));
$("creatorDiscordLink").addEventListener("click", event => {
  event.preventDefault();
  window.nexus.openDiscord();
});

const reminderFields = [
  ["stickyNote", "nexus-sticky-note", "stickyStatus", "NOTE SAVED"],
  ["tomorrowPlan", "nexus-tomorrow-plan", "tomorrowStatus", "PLAN SAVED"]
];
reminderFields.forEach(([fieldId, storageKey]) => {
  const field = $(fieldId);
  field.value = localStorage.getItem(storageKey) || "";
  field.addEventListener("input", () => localStorage.setItem(storageKey, field.value));
});
$("saveSticky").onclick = () => { localStorage.setItem("nexus-sticky-note", $("stickyNote").value); $("stickyStatus").textContent = "NOTE SAVED"; };
$("saveTomorrow").onclick = () => { localStorage.setItem("nexus-tomorrow-plan", $("tomorrowPlan").value); $("tomorrowStatus").textContent = "PLAN SAVED"; };

const appNames = { steam: "STEAM", roblox: "ROBLOX", discord: "DISCORD", epic: "EPIC GAMES", youtube: "YOUTUBE", twitch: "TWITCH", explorer: "FILES" };
const appIcons = { steam: "S", roblox: "◇", discord: "◉", epic: "E", youtube: "▶", twitch: "▣", explorer: "▰" };
let recentApps = JSON.parse(localStorage.getItem("nexus-recent-apps") || "[]");
let activeApp = null;
function formatAppTime(seconds) {
  const minutes = Math.floor(seconds / 60), remainder = seconds % 60;
  return minutes ? `${minutes}m ${String(remainder).padStart(2, "0")}s` : `${remainder}s`;
}
function renderRecentApps() {
  const list = $("recentAppsList"); list.replaceChildren();
  if (!recentApps.length) { list.innerHTML = '<div class="empty-state">Open an app from QUICK LAUNCH to see it here.</div>'; return; }
  recentApps.forEach(app => {
    const button = document.createElement("button"); button.className = "recent-app-row";
    const icon = document.createElement("span"); icon.className = `app-icon ${app.key}`; icon.textContent = appIcons[app.key] || "•";
    const name = document.createElement("span"); name.className = "recent-app-name"; name.innerHTML = `<b>${appNames[app.key] || app.key}</b><small>CLICK TO OPEN</small>`;
    const time = document.createElement("span"); time.className = "recent-app-time"; time.dataset.appTime = app.key;
    button.append(icon, name, time); button.onclick = () => openTrackedApp(app.key); list.append(button);
  });
  updateRecentAppTimes();
}
function updateRecentAppTimes() {
  recentApps.forEach(app => {
    const liveSeconds = activeApp?.key === app.key ? Math.floor((Date.now() - activeApp.startedAt) / 1000) : 0;
    const node = document.querySelector(`[data-app-time="${app.key}"]`);
    if (node) node.textContent = formatAppTime(app.seconds + liveSeconds);
  });
}
function openTrackedApp(key) {
  if (activeApp) {
    const previous = recentApps.find(app => app.key === activeApp.key);
    if (previous) previous.seconds += Math.floor((Date.now() - activeApp.startedAt) / 1000);
  }
  const existing = recentApps.find(app => app.key === key);
  if (existing) recentApps = [existing, ...recentApps.filter(app => app.key !== key)];
  else recentApps.unshift({ key, seconds: 0 });
  recentApps = recentApps.slice(0, 8);
  activeApp = { key, startedAt: Date.now() };
  localStorage.setItem("nexus-recent-apps", JSON.stringify(recentApps));
  window.nexus.openApp(key);
  renderRecentApps();
}
window.addEventListener("beforeunload", () => {
  if (!activeApp) return;
  const current = recentApps.find(app => app.key === activeApp.key);
  if (current) current.seconds += Math.floor((Date.now() - activeApp.startedAt) / 1000);
  localStorage.setItem("nexus-recent-apps", JSON.stringify(recentApps));
});
document.querySelectorAll("[data-app]").forEach(btn => btn.addEventListener("click", () => openTrackedApp(btn.dataset.app)));
setInterval(updateRecentAppTimes, 1000);
renderRecentApps();

// Focus timer and saved priorities.
let focusSeconds = 25 * 60;
let focusTimerId = null;
let focusRunning = false;
let priorities = JSON.parse(localStorage.getItem("nexus-priorities") || "[]");
function renderFocusTime() {
  const minutes = Math.floor(focusSeconds / 60), seconds = focusSeconds % 60;
  $("focusTimer").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
function renderPriorities() {
  const list = $("priorityList"); list.replaceChildren();
  if (!priorities.length) { list.innerHTML = '<div class="empty-state">Add one small next step to get started.</div>'; return; }
  priorities.forEach((priority, index) => {
    const row = document.createElement("label"); row.className = "priority-row";
    const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = !!priority.done;
    const text = document.createElement("span"); text.textContent = priority.text; text.className = priority.done ? "done" : "";
    const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.title = "Remove priority";
    checkbox.onchange = () => { priority.done = checkbox.checked; localStorage.setItem("nexus-priorities", JSON.stringify(priorities)); renderPriorities(); };
    remove.onclick = event => { event.preventDefault(); priorities.splice(index, 1); localStorage.setItem("nexus-priorities", JSON.stringify(priorities)); renderPriorities(); };
    row.append(checkbox, text, remove); list.append(row);
  });
}
function addPriority() {
  const input = $("priorityInput"), text = input.value.trim(); if (!text) return;
  priorities.push({ text, done: false }); priorities = priorities.slice(-8); localStorage.setItem("nexus-priorities", JSON.stringify(priorities)); input.value = ""; renderPriorities();
}
function setFocusMinutes(minutes) { focusSeconds = minutes * 60; focusRunning = false; clearInterval(focusTimerId); $("focusStart").textContent = "START"; $("focusTimerStatus").textContent = "READY"; renderFocusTime(); }
$("focusStart").onclick = () => {
  if (focusRunning) { focusRunning = false; clearInterval(focusTimerId); $("focusStart").textContent = "RESUME"; $("focusTimerStatus").textContent = "PAUSED"; return; }
  focusRunning = true; $("focusStart").textContent = "PAUSE"; $("focusTimerStatus").textContent = "FOCUSING";
  focusTimerId = setInterval(() => { focusSeconds -= 1; renderFocusTime(); if (focusSeconds <= 0) { clearInterval(focusTimerId); focusRunning = false; $("focusStart").textContent = "START"; $("focusTimerStatus").textContent = "COMPLETE"; $("focusMessage").textContent = "Focus session complete. Nice work."; window.nexus.notify("Your NEXUS focus session is complete."); } }, 1000);
};
$("focusReset").onclick = () => setFocusMinutes(25);
document.querySelectorAll("[data-minutes]").forEach(button => button.addEventListener("click", () => { document.querySelectorAll("[data-minutes]").forEach(item => item.classList.remove("active")); button.classList.add("active"); setFocusMinutes(Number(button.dataset.minutes)); }));
$("addPriority").onclick = addPriority;
$("priorityInput").addEventListener("keydown", event => { if (event.key === "Enter") addPriority(); });
renderFocusTime(); renderPriorities();

function focusMusicEmbed(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      const videoId = parsed.searchParams.get("v") || parsed.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];
      if (videoId) return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    }
    if (parsed.hostname === "youtu.be") {
      const videoId = parsed.pathname.slice(1).split("/")[0];
      if (videoId) return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    }
    if (parsed.hostname.includes("open.spotify.com")) {
      const match = parsed.pathname.match(/\/(track|album|playlist|episode|show)\/([^/?]+)/);
      if (match) return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
    }
  } catch { return null; }
  return null;
}
function loadFocusMusic() {
  const input = $("focusMusicUrl"), url = input.value.trim(), embedded = focusMusicEmbed(url);
  if (!embedded) {
    $("focusMusicStatus").textContent = "NOT SUPPORTED";
    $("focusMusicEmpty").textContent = "Use a YouTube or Spotify link for the in-app player.";
    $("focusMusicEmpty").hidden = false;
    $("focusMusicFrame").hidden = true;
    $("openFocusMusic").hidden = true;
    return;
  }
  $("focusMusicFrame").src = embedded;
  $("focusMusicFrame").hidden = false;
  $("focusMusicEmpty").hidden = true;
  $("openFocusMusic").hidden = false;
  $("openFocusMusic").onclick = () => window.nexus.openMedia(url);
  $("focusMusicStatus").textContent = "PLAYING";
  localStorage.setItem("nexus-focus-music-url", url);
}
$("loadFocusMusic").onclick = loadFocusMusic;
$("focusMusicUrl").addEventListener("keydown", event => { if (event.key === "Enter") loadFocusMusic(); });
const savedFocusMusic = localStorage.getItem("nexus-focus-music-url");
if (savedFocusMusic) { $("focusMusicUrl").value = savedFocusMusic; loadFocusMusic(); }

const notesInput = $("notesInput");
notesInput.value = localStorage.getItem("nexus-notes") || "";
notesInput.addEventListener("input", () => {
  localStorage.setItem("nexus-notes", notesInput.value);
  $("notesStatus").textContent = "SAVED";
});
$("clearNotes").onclick = () => {
  notesInput.value = "";
  localStorage.removeItem("nexus-notes");
  $("notesStatus").textContent = "CLEARED";
};

const habitDefaults = ["Drink water", "Move for 10 minutes", "Read or learn", "Tidy one small area"];
let habits;
try { habits = JSON.parse(localStorage.getItem("nexus-habits") || "null"); } catch { habits = null; }
habits = Array.isArray(habits) && habits.length ? habits : habitDefaults.map(text => ({ text, done: false }));
function renderHabits() {
  const list = $("habitList"); list.replaceChildren();
  const done = habits.filter(habit => habit.done).length;
  $("habitCount").textContent = `${done} / ${habits.length} DONE`;
  habits.forEach(habit => {
    const row = document.createElement("label"); row.className = "habit-row";
    const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = !!habit.done;
    const text = document.createElement("span"); text.textContent = habit.text; text.className = habit.done ? "done" : "";
    checkbox.onchange = () => { habit.done = checkbox.checked; localStorage.setItem("nexus-habits", JSON.stringify(habits)); renderHabits(); updateTodayBriefing(); };
    row.append(checkbox, text); list.append(row);
  });
}
$("resetHabits").onclick = () => { habits.forEach(habit => { habit.done = false; }); localStorage.setItem("nexus-habits", JSON.stringify(habits)); renderHabits(); updateTodayBriefing(); };
renderHabits();

let tasks;
try { tasks = JSON.parse(localStorage.getItem("nexus-tasks") || "[]"); } catch { tasks = []; }
if (!Array.isArray(tasks)) tasks = [];
function renderTasks() {
  const list = $("taskList"); list.replaceChildren();
  const open = tasks.filter(task => !task.done).length;
  $("taskCount").textContent = `${open} OPEN`;
  if (!tasks.length) { list.innerHTML = '<div class="empty-state">Add a task to get started.</div>'; return; }
  const priorityRank = { high: 0, medium: 1, low: 2 };
  tasks.sort((a, b) => Number(!!a.done) - Number(!!b.done) || (priorityRank[a.priority || "medium"] - priorityRank[b.priority || "medium"]));
  tasks.forEach((task, index) => {
    const row = document.createElement("div"); row.className = "task-row priority-" + (task.priority || "medium");
    const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = !!task.done;
    const text = document.createElement("span"); text.textContent = task.text; text.className = task.done ? "done" : "";
    const priority = document.createElement("small"); priority.className = "task-priority " + (task.priority || "medium"); priority.textContent = (task.priority || "medium").toUpperCase();
    const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.title = "Remove task";
    checkbox.onchange = () => { task.done = checkbox.checked; localStorage.setItem("nexus-tasks", JSON.stringify(tasks)); renderTasks(); updateTodayBriefing(); };
    remove.onclick = () => { tasks.splice(index, 1); localStorage.setItem("nexus-tasks", JSON.stringify(tasks)); renderTasks(); updateTodayBriefing(); };
    row.append(checkbox, text, priority, remove); list.append(row);
  });
  localStorage.setItem("nexus-tasks", JSON.stringify(tasks));
}
function addTask() {
  const input = $("taskInput"), text = input.value.trim(); if (!text) return;
  tasks.push({ text, done: false, priority: $("taskPriority").value }); tasks = tasks.slice(-30); localStorage.setItem("nexus-tasks", JSON.stringify(tasks)); input.value = ""; renderTasks(); updateTodayBriefing();
}
$("addTask").onclick = addTask;
$("taskInput").addEventListener("keydown", event => { if (event.key === "Enter") addTask(); });
$("clearCompletedTasks").onclick = () => { tasks = tasks.filter(task => !task.done); localStorage.setItem("nexus-tasks", JSON.stringify(tasks)); renderTasks(); updateTodayBriefing(); };
renderTasks();

function updateTodayBriefing() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "GOOD MORNING" : hour < 18 ? "GOOD AFTERNOON" : "GOOD EVENING";
  const openTasks = tasks.filter(task => !task.done).length;
  const doneHabits = habits.filter(habit => habit.done).length;
  const todayEvents = events[dateKey(new Date())]?.length || 0;
  $("greetingText").textContent = greeting;
  $("briefingText").textContent = openTasks ? `You have ${openTasks} ${openTasks === 1 ? "task" : "tasks"} waiting. Make the next move count.` : "Your task list is clear. Choose a focus and make something great.";
  $("todayTaskStat").textContent = openTasks;
  $("todayEventStat").textContent = todayEvents;
  $("todayHabitStat").textContent = `${habits.length ? Math.round(doneHabits / habits.length * 100) : 0}%`;
  updateMissionControl();
}
updateTodayBriefing();

function recordDailySnapshot() {
  let log;
  try { log = JSON.parse(localStorage.getItem("nexus-daily-log") || "{}"); } catch { log = {}; }
  const today = dateKey(new Date());
  log[today] = { tasksDone: tasks.filter(task => task.done).length, tasksTotal: tasks.length, habitsDone: habits.filter(habit => habit.done).length, habitsTotal: habits.length, events: events[today]?.length || 0 };
  localStorage.setItem("nexus-daily-log", JSON.stringify(log));
  let streakDays;
  try { streakDays = JSON.parse(localStorage.getItem("nexus-habit-days") || "{}"); } catch { streakDays = {}; }
  streakDays[today] = habits.length > 0 && habits.every(habit => habit.done);
  localStorage.setItem("nexus-habit-days", JSON.stringify(streakDays));
}

function renderTodayQueue() {
  const queue = $("todayQueue"); if (!queue) return;
  const items = [];
  tasks.filter(task => !task.done).slice(0, 3).forEach(task => items.push(["TASK", task.text, "task"]));
  habits.filter(habit => !habit.done).slice(0, 2).forEach(habit => items.push(["HABIT", habit.text, "habit"]));
  (events[dateKey(new Date())] || []).slice(0, 2).forEach(event => items.push(["EVENT", event, "event"]));
  $("queueCount").textContent = items.length + " ITEM" + (items.length === 1 ? "" : "S");
  queue.replaceChildren();
  if (!items.length) { queue.innerHTML = '<div class="empty-state">Your queue is clear.</div>'; return; }
  items.forEach(item => {
    const row = document.createElement("div"); row.className = "queue-item " + item[2];
    const label = document.createElement("small"); label.textContent = item[0];
    const value = document.createElement("span"); value.textContent = item[1];
    row.append(label, value); queue.append(row);
  });
}

function renderWeeklyPulse() {
  const target = $("weeklyPulse"); if (!target) return;
  let log;
  try { log = JSON.parse(localStorage.getItem("nexus-daily-log") || "{}"); } catch { log = {}; }
  target.replaceChildren();
  const now = new Date(), values = [];
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(now); day.setHours(0, 0, 0, 0); day.setDate(now.getDate() - offset);
    const entry = log[dateKey(day)] || {};
    const taskPart = entry.tasksTotal ? entry.tasksDone / entry.tasksTotal : 0;
    const habitPart = entry.habitsTotal ? entry.habitsDone / entry.habitsTotal : 0;
    const value = Math.round((taskPart * .55 + habitPart * .45) * 100);
    values.push(value);
    const column = document.createElement("div"); column.className = "pulse-day" + (offset === 0 ? " today" : "");
    column.style.setProperty("--pulse-height", Math.max(4, value) + "%");
    const bar = document.createElement("span"); bar.className = "pulse-bar";
    const label = document.createElement("small"); label.textContent = day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2).toUpperCase();
    column.append(bar, label); target.append(column);
  }
  const average = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  $("pulseLabel").textContent = average >= 70 ? "ON FIRE" : average >= 30 ? "IN MOTION" : "STARTING";
  $("pulseSummary").textContent = average + "% average progress across the last 7 days.";
}

function renderHabitStreak() {
  let days;
  try { days = JSON.parse(localStorage.getItem("nexus-habit-days") || "{}"); } catch { days = {}; }
  let streak = 0, cursor = new Date(); cursor.setHours(0, 0, 0, 0);
  while (days[dateKey(cursor)]) { streak++; cursor.setDate(cursor.getDate() - 1); }
  $("habitStreak").textContent = streak + " DAY" + (streak === 1 ? "" : "S");
  $("streakMessage").textContent = streak ? "Keep the chain alive today." : "Complete every habit today to start a streak.";
}

function updateMissionControl() {
  recordDailySnapshot();
  const openTasks = tasks.filter(task => !task.done);
  const doneHabits = habits.filter(habit => habit.done).length;
  const todayEvents = events[dateKey(new Date())]?.length || 0;
  const totalHabits = habits.length || 1;
  const taskScore = tasks.length ? Math.round((tasks.length - openTasks.length) / tasks.length * 100) : 0;
  const habitScore = Math.round(doneHabits / totalHabits * 100);
  const momentum = Math.round(taskScore * .45 + habitScore * .4 + (todayEvents ? 15 : 0));
  const ring = $("momentumRing");
  if (!ring) return;
  ring.style.setProperty("--momentum", `${momentum}%`);
  $("momentumValue").textContent = `${momentum}%`;
  $("momentumLabel").textContent = momentum >= 75 ? "LOCKED IN" : momentum >= 35 ? "BUILDING" : "READY";
  $("momentumTitle").textContent = momentum >= 75 ? "You are in the zone." : momentum >= 35 ? "You have momentum." : "Your day is a blank canvas.";
  $("momentumDetail").textContent = momentum >= 75 ? "Strong work. Protect the streak and finish with intention." : `${doneHabits}/${totalHabits} habits done · ${openTasks.length} tasks open · ${todayEvents} events today.`;
  const next = openTasks[0];
  if (next) {
    $("nextMoveIcon").textContent = "T";
    $("nextMoveType").textContent = "NEXT TASK";
    $("nextMoveText").textContent = next.text;
    $("nextMoveButton").textContent = "OPEN TASKS";
    $("nextMoveButton").dataset.openTab = "tasks";
  } else if (habits.some(habit => !habit.done)) {
    $("nextMoveIcon").textContent = "H";
    $("nextMoveType").textContent = "NEXT HABIT";
    $("nextMoveText").textContent = habits.find(habit => !habit.done).text;
    $("nextMoveButton").textContent = "OPEN HABITS";
    $("nextMoveButton").dataset.openTab = "habits";
  } else {
    $("nextMoveIcon").textContent = "✓";
    $("nextMoveType").textContent = "STATUS";
    $("nextMoveText").textContent = "Everything important is handled.";
    $("nextMoveButton").textContent = "OPEN FOCUS";
    $("nextMoveButton").dataset.openTab = "focus";
  }
  renderTodayQueue();
  renderWeeklyPulse();
  renderHabitStreak();
}

function quickCapture() {
  const input = $("quickCaptureInput"), text = input.value.trim();
  if (!text) return;
  tasks.push({ text, done: false, priority: "medium" }); tasks = tasks.slice(-30);
  localStorage.setItem("nexus-tasks", JSON.stringify(tasks)); input.value = "";
  $("captureStatus").textContent = "TASK SAVED TO YOUR INBOX";
  $("captureStatus").classList.add("success");
  renderTasks(); updateTodayBriefing();
  setTimeout(() => { $("captureStatus").textContent = "Press Enter to save."; $("captureStatus").classList.remove("success"); }, 2400);
}
$("quickCaptureButton").onclick = quickCapture;
$("quickCaptureInput").addEventListener("keydown", event => { if (event.key === "Enter") quickCapture(); });

const commandItems = [
  ["dashboard", "DASHBOARD", "Clock, weather, calendar, apps, and performance", "N"],
  ["reminders", "REMINDERS", "Sticky notes and tomorrow planning", "R"],
  ["apps", "APPS", "Recent destinations and session time", "A"],
  ["focus", "FOCUS", "Timer, priorities, and focus music", "F"],
  ["notes", "NOTES", "Private scratchpad saved on this PC", "N"],
  ["habits", "HABITS", "Build a simple daily streak", "H"],
  ["tasks", "TASKS", "Track what needs your attention", "T"],
  ["updates", "UPDATES", "Changelog and automatic update check", "U"],
  ["creator", "ABOUT THE CREATOR", "Meet Blue Inferno and join the Discord", "C"],
  ["more", "MORE", "Browse every NEXUS workspace", "⋯"]
];
const commandBackdrop = $("commandBackdrop"), commandInput = $("commandInput"), commandResults = $("commandResults");
let commandSelection = 0, visibleCommands = commandItems;
function renderCommands(query = "") {
  const needle = query.trim().toLowerCase();
  visibleCommands = commandItems.filter(([, name, description]) => !needle || `${name} ${description}`.toLowerCase().includes(needle));
  commandSelection = Math.min(commandSelection, Math.max(0, visibleCommands.length - 1));
  commandResults.replaceChildren();
  visibleCommands.forEach(([tab, name, description, icon], index) => {
    const item = document.createElement("button"); item.className = `command-item${index === commandSelection ? " selected" : ""}`;
    item.innerHTML = `<span class="command-icon">${icon}</span><span><b>${name}</b><small>${description}</small></span>`;
    item.onclick = () => { switchTab(tab); closeCommands(); };
    commandResults.append(item);
  });
  if (!visibleCommands.length) commandResults.innerHTML = '<div class="empty-state">No matching commands.</div>';
}
function openCommands() { commandBackdrop.classList.add("visible"); commandInput.value = ""; renderCommands(); setTimeout(() => commandInput.focus(), 0); }
function closeCommands() { commandBackdrop.classList.remove("visible"); }
function chooseCommand() { if (visibleCommands[commandSelection]) { switchTab(visibleCommands[commandSelection][0]); closeCommands(); } }
$("commandPaletteBtn").onclick = openCommands;
$("closeCommand").onclick = closeCommands;
commandBackdrop.addEventListener("click", event => { if (event.target === commandBackdrop) closeCommands(); });
commandInput.addEventListener("input", () => { commandSelection = 0; renderCommands(commandInput.value); });
commandInput.addEventListener("keydown", event => {
  if (event.key === "ArrowDown") { event.preventDefault(); commandSelection = Math.min(commandSelection + 1, visibleCommands.length - 1); renderCommands(commandInput.value); }
  if (event.key === "ArrowUp") { event.preventDefault(); commandSelection = Math.max(commandSelection - 1, 0); renderCommands(commandInput.value); }
  if (event.key === "Enter") { event.preventDefault(); chooseCommand(); }
});
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommands(); }
  if (event.key === "Escape" && commandBackdrop.classList.contains("visible")) closeCommands();
});

$("notifyBtn").onclick=()=>window.nexus.notify("Your NEXUS command center is ready.");
$("fullscreenBtn").onclick=()=>window.nexus.exitFullscreen();

// Personalization settings: themes, custom background, and Windows startup.
const settingsBackdrop = $("settingsBackdrop");
const themeNames = ["nexus", "violet", "emerald", "crimson", "light"];
function applyTheme(theme) {
  const safeTheme = themeNames.includes(theme) ? theme : "nexus";
  document.body.dataset.theme = safeTheme;
  localStorage.setItem("nexus-theme", safeTheme);
  document.querySelectorAll("[data-theme-choice]").forEach(button => {
    button.classList.toggle("active", button.dataset.themeChoice === safeTheme);
  });
}
function applyBackground(src) {
  if (src) {
    document.body.style.backgroundImage = `linear-gradient(rgba(5,9,19,.76),rgba(5,9,19,.84)),url("${src}")`;
    document.body.classList.add("custom-bg");
  } else {
    document.body.style.backgroundImage = "";
    document.body.classList.remove("custom-bg");
  }
}
function openSettings() { settingsBackdrop.classList.add("visible"); settingsBackdrop.setAttribute("aria-hidden", "false"); }
function closeSettings() { settingsBackdrop.classList.remove("visible"); settingsBackdrop.setAttribute("aria-hidden", "true"); }
$("settingsBtn").onclick = openSettings;
$("closeSettings").onclick = closeSettings;
settingsBackdrop.addEventListener("click", event => { if (event.target === settingsBackdrop) closeSettings(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeSettings(); });
document.querySelectorAll("[data-theme-choice]").forEach(button => button.addEventListener("click", () => applyTheme(button.dataset.themeChoice)));
applyTheme(localStorage.getItem("nexus-theme") || "nexus");
$("chooseBackground").onclick = () => $("backgroundFile").click();
$("backgroundFile").addEventListener("change", event => {
  const file = event.target.files[0]; if (!file) return;
  if (!file.type.startsWith("image/")) { $("settingsStatus").textContent = "Please choose an image file."; return; }
  if (file.size > 5 * 1024 * 1024) { $("settingsStatus").textContent = "Choose an image smaller than 5 MB."; return; }
  const reader = new FileReader();
  reader.onload = () => { localStorage.setItem("nexus-background", reader.result); applyBackground(reader.result); $("settingsStatus").textContent = "Background saved on this PC."; };
  reader.readAsDataURL(file);
});
$("resetBackground").onclick = () => { localStorage.removeItem("nexus-background"); $("backgroundFile").value = ""; applyBackground(""); $("settingsStatus").textContent = "Default background restored."; };
const savedBg = localStorage.getItem("nexus-background"); if (savedBg) applyBackground(savedBg);
async function loadStartupSetting() {
  try {
    const result = await window.nexus.getStartupSetting();
    $("startupToggle").checked = !!result.enabled;
    $("startupToggle").disabled = !result.supported;
    if (!result.supported) $("settingsStatus").textContent = "Windows startup controls are only available on Windows.";
  } catch { $("startupToggle").disabled = true; $("settingsStatus").textContent = "Could not read the Windows startup setting."; }
}
$("startupToggle").addEventListener("change", async event => {
  const requested = event.target.checked; event.target.disabled = true;
  try {
    const result = await window.nexus.setStartupSetting(requested);
    event.target.checked = !!result.enabled;
    $("settingsStatus").textContent = result.enabled ? "NEXUS DASH will open when you sign in to Windows." : "NEXUS DASH will not open automatically.";
  } catch { event.target.checked = !requested; $("settingsStatus").textContent = "Could not update the Windows startup setting."; }
  finally { event.target.disabled = false; }
});
loadStartupSetting();
const changelogBackdrop = $("changelogBackdrop");
function openChangelog() { changelogBackdrop.classList.add("visible"); changelogBackdrop.setAttribute("aria-hidden", "false"); }
function closeChangelog() { changelogBackdrop.classList.remove("visible"); changelogBackdrop.setAttribute("aria-hidden", "true"); }
$("changelogBtn").onclick = openChangelog;
$("closeChangelog").onclick = closeChangelog;
changelogBackdrop.addEventListener("click", event => { if (event.target === changelogBackdrop) closeChangelog(); });
window.nexus.getVersion().then(version => { $("currentVersion").textContent = `VERSION ${version}`; }).catch(() => {});
fetch("https://api.github.com/repos/KingButterThe3rd/nexus-dash/releases/latest", { headers: { Accept: "application/vnd.github+json" } }).then(response => response.ok ? response.json() : null).then(release => {
  if (!release?.body?.trim()) return;
  const remote = $("remoteChangelog"); remote.replaceChildren(); remote.hidden = false;
  const title = document.createElement("b"); title.textContent = `LATEST PUBLISHED RELEASE · ${release.tag_name}`;
  const notes = document.createElement("p"); notes.textContent = release.body;
  remote.append(title, notes);
}).catch(() => {});
$("checkUpdates").onclick = async () => {
  $("updateMessage").textContent = "Checking for updates...";
  const result = await window.nexus.checkForUpdates();
  if (!result.configured) { $("updateMessage").textContent = "Automatic updates are not configured for this build yet."; return; }
  if (result.status === "error") $("updateMessage").textContent = result.message;
  else if (result.status === "available") $("updateMessage").textContent = `Version ${result.version} is available. Downloading it now...`;
  else $("updateMessage").textContent = `You are running the latest available version (${result.version || "current"}).`;
};
$("updatesCheckButton").onclick = openChangelog;
window.nexus.onUpdateStatus(({ status, detail }) => {
  const messages = { checking: "Checking for updates...", available: `Version ${detail} is available.`, downloading: `Downloading update... ${detail}`, downloaded: `Version ${detail} is ready to install.`, current: `You are up to date (${detail}).`, error: `Update check failed: ${detail}` };
  $("updateMessage").textContent = messages[status] || detail;
  $("installUpdate").hidden = status !== "downloaded";
  if (status === "available") window.nexus.downloadUpdate();
});
$("installUpdate").onclick = () => window.nexus.installUpdate();
window.addEventListener("load", () => setTimeout(() => $("splashScreen").classList.add("splash-hidden"), 900));

// URL-first media playlist. Links are validated in the renderer and again in the main process.
const mediaHostTypes = { "youtube.com": "YOUTUBE", "www.youtube.com": "YOUTUBE", "youtu.be": "YOUTUBE", "tiktok.com": "TIKTOK", "www.tiktok.com": "TIKTOK", "vm.tiktok.com": "TIKTOK", "open.spotify.com": "SPOTIFY", "spotify.com": "SPOTIFY" };
let mediaPlaylist = JSON.parse(localStorage.getItem("nexus-media-playlist") || "[]");
let selectedMedia = mediaPlaylist[0] || null;
function mediaType(url) { try { return mediaHostTypes[new URL(url).hostname.toLowerCase()] || null; } catch { return null; } }
function mediaLabel(item) { try { const url = new URL(item.url); return `${item.type} · ${url.pathname.replace(/^\//, "").slice(0, 38) || "shared media"}`; } catch { return item.url; } }
function renderMediaPlaylist() {
  const list = $("mediaPlaylist"); if (!list) return; list.replaceChildren();
  if (!mediaPlaylist.length) { list.innerHTML = '<div class="empty-state">Your saved links will appear here.</div>'; return; }
  mediaPlaylist.forEach(item => {
    const row = document.createElement("div"); row.className = `media-playlist-row${selectedMedia?.url === item.url ? " active" : ""}`;
    const button = document.createElement("button"); button.className = "media-play-button"; button.textContent = "▶"; button.title = "Open media";
    const label = document.createElement("span"); label.textContent = mediaLabel(item);
    const remove = document.createElement("button"); remove.className = "media-remove"; remove.textContent = "×"; remove.title = "Remove from playlist";
    button.onclick = () => { selectedMedia = item; $("trackTitle").textContent = mediaLabel(item); $("trackArtist").textContent = "Saved media link"; $("dockDevice").textContent = item.type; renderMediaPlaylist(); window.nexus.openMedia(item.url); };
    label.onclick = button.onclick;
    remove.onclick = () => { mediaPlaylist = mediaPlaylist.filter(entry => entry.url !== item.url); selectedMedia = mediaPlaylist[0] || null; localStorage.setItem("nexus-media-playlist", JSON.stringify(mediaPlaylist)); renderMediaPlaylist(); };
    row.append(button, label, remove); list.append(row);
  });
}
function addMediaUrl() {
  const input = $("mediaUrlInput"), url = input.value.trim(), type = mediaType(url);
  if (!type) { $("mediaStatus").textContent = "INVALID URL"; $("mediaMessage").textContent = "Use a YouTube, TikTok, or Spotify URL."; return; }
  const item = { url, type, addedAt: Date.now() };
  mediaPlaylist = [item, ...mediaPlaylist.filter(entry => entry.url !== url)].slice(0, 30);
  selectedMedia = item; localStorage.setItem("nexus-media-playlist", JSON.stringify(mediaPlaylist)); input.value = "";
  $("mediaStatus").textContent = type; $("mediaMessage").textContent = "Saved to your playlist. Click the play button to open it."; $("trackTitle").textContent = mediaLabel(item); $("trackArtist").textContent = "Saved media link"; $("dockDevice").textContent = type;
  renderMediaPlaylist(); window.nexus.openMedia(url);
}
$("addMediaUrl").onclick = addMediaUrl;
$("mediaUrlInput").addEventListener("keydown", event => { if (event.key === "Enter") addMediaUrl(); });
renderMediaPlaylist();
$("togglePlayback").onclick = () => selectedMedia && window.nexus.openMedia(selectedMedia.url);
$("dockOpenMedia").onclick = () => selectedMedia && window.nexus.openMedia(selectedMedia.url);
$("previousTrack").onclick = () => { if (!selectedMedia || !mediaPlaylist.length) return; const index = mediaPlaylist.findIndex(item => item.url === selectedMedia.url); selectedMedia = mediaPlaylist[(index + 1) % mediaPlaylist.length]; renderMediaPlaylist(); };
$("nextTrack").onclick = () => { if (!selectedMedia || !mediaPlaylist.length) return; const index = mediaPlaylist.findIndex(item => item.url === selectedMedia.url); selectedMedia = mediaPlaylist[(index - 1 + mediaPlaylist.length) % mediaPlaylist.length]; renderMediaPlaylist(); };
if (selectedMedia) { $("trackTitle").textContent = mediaLabel(selectedMedia); $("trackArtist").textContent = "Saved media link"; $("dockDevice").textContent = selectedMedia.type; }

// Spotify Web Playback SDK with PKCE account connection.
let spotifyPlayer = null;
let spotifyDeviceId = null;
let spotifyState = null;
let spotifyProgressTimer = null;
let spotifyRepeat = "off";
let spotifyShuffle = false;
const formatTime = ms => `${Math.floor((ms || 0) / 60000)}:${String(Math.floor(((ms || 0) % 60000) / 1000)).padStart(2, "0")}`;
function setSpotifyStatus(text, connected = false) {
  $("spotifyStatus").textContent = text;
  $("disconnectSpotify").hidden = !connected;
}
async function spotifyApi(path, method = "GET", body = null) {
  const info = await window.nexus.getSpotifyToken();
  if (!info.accessToken) throw new Error("Connect your Spotify account first.");
  const response = await fetch(`https://api.spotify.com/v1${path}`, { method, headers: { Authorization: `Bearer ${info.accessToken}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!response.ok && response.status !== 204) { const data = await response.json().catch(() => ({})); throw new Error(data.error?.message || `Spotify returned ${response.status}`); }
  return response.status === 204 ? null : response.json();
}
function renderSpotifyState(state) {
  spotifyState = state;
  const track = state?.track_window?.current_track;
  if (track) {
    $("trackTitle").textContent = track.name;
    $("trackArtist").textContent = track.artists.map(a => a.name).join(", ");
    $("trackArt").src = track.album.images?.[0]?.url || "";
    $("trackArt").style.visibility = track.album.images?.length ? "visible" : "hidden";
    $("totalTime").textContent = formatTime(state.duration);
    $("dockDevice").textContent = state.paused ? "PAUSED" : "PLAYING";
    $("togglePlayback").textContent = state.paused ? "▶" : "Ⅱ";
  }
  if (state) { $("trackProgress").max = Math.max(1, state.duration || 1); $("trackProgress").value = state.position || 0; $("elapsedTime").textContent = formatTime(state.position); }
}
async function initializeSpotifyPlayer() {
  if (spotifyPlayer || !window.Spotify) return;
  spotifyPlayer = new Spotify.Player({ name: "NEXUS DASH", volume: 0.8, getOAuthToken: async cb => { const t = await window.nexus.getSpotifyToken(); if (t.accessToken) cb(t.accessToken); } });
  spotifyPlayer.addListener("ready", async ({ device_id }) => {
    spotifyDeviceId = device_id;
    setSpotifyStatus("CONNECTED", true);
    $("spotifyMessage").textContent = "Spotify connected. Use Spotify's device picker or start playback here.";
    try { await spotifyApi("/me/player", "PUT", { device_ids: [device_id], play: false }); } catch (e) { $("spotifyMessage").textContent = e.message; }
  });
  spotifyPlayer.addListener("not_ready", () => { spotifyDeviceId = null; setSpotifyStatus("RECONNECTING", true); });
  spotifyPlayer.addListener("player_state_changed", renderSpotifyState);
  spotifyPlayer.addListener("authentication_error", ({ message }) => { $("spotifyMessage").textContent = message; });
  spotifyPlayer.addListener("account_error", ({ message }) => { $("spotifyMessage").textContent = message || "Spotify Premium is required for in-app playback."; });
  spotifyPlayer.addListener("initialization_error", ({ message }) => { $("spotifyMessage").textContent = message; });
  await spotifyPlayer.connect();
  clearInterval(spotifyProgressTimer);
  spotifyProgressTimer = setInterval(async () => { if (!spotifyPlayer) return; const state = await spotifyPlayer.getCurrentState(); if (state) renderSpotifyState(state); }, 1000);
}
window.onSpotifyWebPlaybackSDKReady = () => { window.spotifySdkReady = true; };
$("connectSpotify").onclick = async () => {
  const clientId = $("spotifyClientId").value.trim();
  if (!clientId) { $("spotifyMessage").textContent = "Add your Spotify Client ID first. See the setup instructions in README.md."; return; }
  localStorage.setItem("nexus-spotify-client-id", clientId);
  $("connectSpotify").disabled = true;
  try {
    await window.nexus.connectSpotify(clientId);
    setSpotifyStatus("WAITING FOR SIGN-IN");
    $("spotifyMessage").textContent = "Finish signing in on Spotify's website. Return here after approval.";
    const started = Date.now();
    const poll = setInterval(async () => {
      try {
        const info = await window.nexus.getSpotifyToken();
        if (info.connected && info.accessToken) { clearInterval(poll); setSpotifyStatus("AUTHENTICATED", true); if (window.Spotify) await initializeSpotifyPlayer(); else { const waitSdk = setInterval(async () => { if (window.Spotify) { clearInterval(waitSdk); await initializeSpotifyPlayer(); } }, 500); } }
        else if (Date.now() - started > 180000) { clearInterval(poll); $("spotifyMessage").textContent = "Sign-in timed out. Press CONNECT ACCOUNT to try again."; }
      } catch (e) { clearInterval(poll); $("spotifyMessage").textContent = e.message; }
    }, 900);
  } catch (e) { $("spotifyMessage").textContent = e.message; }
  finally { $("connectSpotify").disabled = false; }
};
$("disconnectSpotify").onclick = async () => { if (spotifyPlayer) { spotifyPlayer.disconnect(); spotifyPlayer = null; } await window.nexus.disconnectSpotify(); setSpotifyStatus("NOT CONNECTED"); $("trackTitle").textContent = "Not playing"; $("trackArtist").textContent = "Connect Spotify to get started"; $("trackArt").src = ""; $("spotifyMessage").textContent = "Spotify disconnected."; };
$("openSpotify").onclick = () => window.nexus.openSpotify();
$("dockOpenSpotify").onclick = () => window.nexus.openSpotify();
$("togglePlayback").onclick = () => spotifyPlayer?.togglePlay();
$("nextTrack").onclick = () => spotifyPlayer?.nextTrack();
$("previousTrack").onclick = () => spotifyPlayer?.previousTrack();
$("shuffleTrack").onclick = async () => { try { spotifyShuffle = !spotifyShuffle; await spotifyApi(`/me/player/shuffle?state=${spotifyShuffle}`, "PUT"); $("shuffleTrack").classList.toggle("active", spotifyShuffle); } catch (e) { $("spotifyMessage").textContent = e.message; } };
$("repeatTrack").onclick = async () => { try { spotifyRepeat = spotifyRepeat === "off" ? "context" : spotifyRepeat === "context" ? "track" : "off"; await spotifyApi(`/me/player/repeat?state=${spotifyRepeat}`, "PUT"); $("repeatTrack").classList.toggle("active", spotifyRepeat !== "off"); } catch (e) { $("spotifyMessage").textContent = e.message; } };
$("trackProgress").addEventListener("change", async e => { if (spotifyPlayer) await spotifyPlayer.seek(Number(e.target.value)); });

async function searchSpotifyTracks() {
  const query = $("spotifySearchInput").value.trim();
  if (!query) return;
  const results = $("spotifySearchResults");
  results.textContent = "Searching Spotify...";
  try {
    const data = await spotifyApi(`/search?type=track&limit=6&q=${encodeURIComponent(query)}`);
    results.replaceChildren();
    for (const track of data.tracks.items) {
      const button = document.createElement("button");
      button.className = "spotify-result";
      const art = document.createElement("img"); art.src = track.album.images?.[2]?.url || track.album.images?.[0]?.url || ""; art.alt = "";
      const label = document.createElement("span"); label.textContent = `${track.name} · ${track.artists.map(a => a.name).join(", ")}`;
      button.append(art, label);
      button.onclick = async () => {
        try {
          if (!spotifyDeviceId) throw new Error("Wait for the NEXUS DASH Spotify player to connect.");
          await spotifyApi(`/me/player/play?device_id=${encodeURIComponent(spotifyDeviceId)}`, "PUT", { uris: [track.uri] });
          $("spotifyMessage").textContent = `Playing ${track.name}`;
        } catch (e) { $("spotifyMessage").textContent = e.message; }
      };
      results.append(button);
    }
    if (!data.tracks.items.length) results.textContent = "No matching tracks found.";
  } catch (e) { results.textContent = e.message; }
}
$("spotifySearchButton").onclick = searchSpotifyTracks;
$("spotifySearchInput").addEventListener("keydown", e => { if (e.key === "Enter") searchSpotifyTracks(); });

const savedSpotifyClient = localStorage.getItem("nexus-spotify-client-id"); if (savedSpotifyClient) $("spotifyClientId").value = savedSpotifyClient;

// Keep the dock URL-first even when the legacy Spotify controls are present for compatibility.
$("togglePlayback").onclick = () => selectedMedia && window.nexus.openMedia(selectedMedia.url);
$("dockOpenSpotify").onclick = () => selectedMedia && window.nexus.openMedia(selectedMedia.url);
$("previousTrack").onclick = () => { if (!selectedMedia || !mediaPlaylist.length) return; const index = mediaPlaylist.findIndex(item => item.url === selectedMedia.url); selectedMedia = mediaPlaylist[(index + 1) % mediaPlaylist.length]; renderMediaPlaylist(); };
$("nextTrack").onclick = () => { if (!selectedMedia || !mediaPlaylist.length) return; const index = mediaPlaylist.findIndex(item => item.url === selectedMedia.url); selectedMedia = mediaPlaylist[(index - 1 + mediaPlaylist.length) % mediaPlaylist.length]; renderMediaPlaylist(); };
