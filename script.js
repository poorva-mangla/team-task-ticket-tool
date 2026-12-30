// TeamFlow - Daily task, ticket and calendar tracker (browser localStorage)
const STORAGE_TICKETS = "teamflow_tickets";
const STORAGE_TASKS = "teamflow_tasks";
const STORAGE_HOLIDAYS = "teamflow_holidays";

const seedTickets = [
  { id: "TKT-001", requirement: "ECD image slider", project: "ECD", status: "Done", events: [
    { id: "seed-e1", member: "Poorva", type: "Initial work", note: "Added image slider with images.", date: "Day 1" },
    { id: "seed-e2", member: "Rahul", type: "Requirement change", note: "Added required text inside the existing slider.", date: "Day 2" },
    { id: "seed-e3", member: "Neha", type: "Fix / Rework", note: "Fixed slider after it stopped working.", date: "Day 3" }
  ]},
  { id: "TKT-002", requirement: "National Reserve gallery", project: "CBMS", status: "In Progress", events: [
    { id: "seed-e4", member: "Aman", type: "Initial work", note: "Created gallery layout.", date: "Today" },
    { id: "seed-e5", member: "Poorva", type: "Enhancement", note: "Adjusted responsive image sizing.", date: "Today" }
  ]}
];
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const seedTasks = [
  { id: "seed-t1", task: "Added image slider", project: "ECD", status: "Done", priority: "High", member: "Poorva", ticket: "TKT-001", comment: "Added slider and images.", workDate: todayISO() },
  { id: "seed-t2", task: "Added slider text", project: "ECD", status: "Done", priority: "Medium", member: "Rahul", ticket: "TKT-001", comment: "Added required text.", workDate: todayISO() },
  { id: "seed-t3", task: "Fixed broken slider", project: "ECD", status: "Done", priority: "High", member: "Neha", ticket: "TKT-001", comment: "Fixed slider issue.", workDate: todayISO() }
];

function loadArray(key, fallback) {
  try { const saved = JSON.parse(localStorage.getItem(key)); return Array.isArray(saved) ? saved : fallback; }
  catch (_) { return fallback; }
}
let tickets = loadArray(STORAGE_TICKETS, seedTickets);
let tasks = loadArray(STORAGE_TASKS, seedTasks);
let holidays = loadArray(STORAGE_HOLIDAYS, []);
let editingTaskId = null;
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedCalendarDate = todayISO();
// Backward compatibility for tasks saved before the date field existed.
tasks.forEach(task => { if (!task.workDate) task.workDate = todayISO(); });

tickets.forEach(ticket => (ticket.events || []).forEach(entry => { if (entry.date && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(entry.date)) { /* preserve legacy display date */ } }));
function makeId(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function normalize(value) { return String(value || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:]+$/g, ""); }
function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
function persist() {
  localStorage.setItem(STORAGE_TICKETS, JSON.stringify(tickets));
  localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
  localStorage.setItem(STORAGE_HOLIDAYS, JSON.stringify(holidays));
}
function initials(name) { return String(name || "?").trim().split(/\s+/).map(part => part[0] || "").join("").slice(0, 2).toUpperCase(); }
function statusClass(status) { return status === "Done" ? "done" : status === "Blocked" ? "blocked" : "progress"; }
function getTicket(ticketId) { return tickets.find(ticket => ticket.id === ticketId); }
function nextTicketId() {
  const highest = tickets.reduce((max, ticket) => { const match = String(ticket.id).match(/^TKT-(\d+)$/i); return match ? Math.max(max, Number(match[1])) : max; }, 0);
  return `TKT-${String(highest + 1).padStart(3, "0")}`;
}
function formatDate(iso) { if (!iso) return ""; const [y,m,d] = iso.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}); }
function findMatchingTicket(taskName, description, project, excludeTaskId = null) {
  const taskKey = normalize(taskName), descriptionKey = normalize(description), projectKey = normalize(project);
  if (!projectKey || (!taskKey && !descriptionKey)) return null;
  for (const ticket of tickets) {
    if (normalize(ticket.project) !== projectKey) continue;
    const linkedTasks = tasks.filter(task => task.ticket === ticket.id && task.id !== excludeTaskId);
    const headings = [ticket.requirement, ...linkedTasks.map(task => task.task)].map(normalize).filter(Boolean);
    const descriptions = [...linkedTasks.map(task => task.comment), ...(ticket.events || []).map(entry => entry.note)].map(normalize).filter(Boolean);
    if ((taskKey && headings.includes(taskKey)) || (descriptionKey && descriptions.includes(descriptionKey))) return ticket;
  }
  return null;
}
function renderAll() { renderDashboard(); renderTasks(); renderTickets(); renderCalendar(); renderHolidays(); }
function renderDashboard() {
  document.getElementById("mTasks").textContent = tasks.filter(task => task.workDate === todayISO()).length;
  document.getElementById("mOpen").textContent = tickets.filter(ticket => ticket.status !== "Done").length;
  document.getElementById("mRework").textContent = tickets.reduce((count,ticket) => count + (ticket.events || []).filter(entry => entry.type === "Fix / Rework").length,0);
  document.getElementById("mPeople").textContent = new Set(tickets.flatMap(ticket => (ticket.events || []).map(entry => entry.member))).size;
  document.getElementById("recent").innerHTML = tickets.length ? tickets.map(ticket => {
    const people = [...new Set((ticket.events || []).map(entry => entry.member))];
    return `<tr><td><span class="ticket-id">${escapeHTML(ticket.id)}</span></td><td><span class="link" data-history="${escapeHTML(ticket.id)}">${escapeHTML(ticket.requirement)}</span></td><td>${escapeHTML(ticket.project)}</td><td><div class="people">${people.map(person => `<span class="avatar" title="${escapeHTML(person)}">${escapeHTML(initials(person))}</span>`).join("")}</div></td><td>${(ticket.events || []).length} entries</td><td><span class="status ${statusClass(ticket.status)}">${escapeHTML(ticket.status)}</span></td></tr>`;
  }).join("") : `<tr><td colspan="6" class="empty">No work added yet.</td></tr>`;
}
function renderTasks() {
  const query = document.getElementById("taskSearch").value.toLowerCase(), status = document.getElementById("taskStatus").value, priority = document.getElementById("taskPriority").value;
  const filtered = tasks.filter(task => (!query || `${task.task} ${task.project} ${task.member} ${task.comment}`.toLowerCase().includes(query)) && (!status || task.status === status) && (!priority || task.priority === priority));
  document.getElementById("taskBody").innerHTML = filtered.length ? filtered.map((task,index) => {
    const originalIndex = tasks.indexOf(task);
    return `<tr><td>${index+1}</td><td><b>${escapeHTML(task.task)}</b><div class="mini">${escapeHTML(task.member)}</div></td><td>${escapeHTML(task.project)}</td><td>${escapeHTML(formatDate(task.workDate))}</td><td><span class="status ${statusClass(task.status)}">${escapeHTML(task.status)}</span></td><td><span class="priority ${escapeHTML(String(task.priority).toLowerCase())}">${escapeHTML(task.priority)}</span></td><td>${escapeHTML(task.comment || "—")}</td><td><span class="link" data-history="${escapeHTML(task.ticket)}">${escapeHTML(task.ticket || "—")}</span></td><td><button class="btn secondary action-btn" data-edit="${originalIndex}">Edit</button> <button class="btn secondary action-btn" data-delete="${originalIndex}">Delete</button></td></tr>`;
  }).join("") : `<tr><td colspan="9" class="empty">No tasks found.</td></tr>`;
}
function renderTickets() {
  const query = document.getElementById("ticketSearch").value.toLowerCase();
  const filtered = tickets.filter(ticket => `${ticket.id} ${ticket.requirement} ${ticket.project} ${(ticket.events || []).map(entry => entry.member).join(" ")}`.toLowerCase().includes(query));
  document.getElementById("ticketBody").innerHTML = filtered.length ? filtered.map(ticket => {
    const contributors = [...new Set((ticket.events || []).map(entry => entry.member))], rework = (ticket.events || []).filter(entry => entry.type === "Fix / Rework").length;
    return `<tr><td><b class="ticket-id">${escapeHTML(ticket.id)}</b></td><td>${escapeHTML(ticket.requirement)}</td><td>${escapeHTML(ticket.project)}</td><td>${contributors.length} <span class="mini">(${escapeHTML(contributors.join(", "))})</span></td><td>${(ticket.events || []).length}</td><td>${rework}</td><td><span class="status ${statusClass(ticket.status)}">${escapeHTML(ticket.status)}</span></td><td><span class="link" data-history="${escapeHTML(ticket.id)}">View history</span></td></tr>`;
  }).join("") : `<tr><td colspan="8" class="empty">No tickets found.</td></tr>`;
}
function showView(id, button) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  const target = document.getElementById(id); if (target) target.classList.add("active");
  document.querySelectorAll(".nav button").forEach(navButton => navButton.classList.remove("active"));
  if (button) button.classList.add("active");
  renderAll();
}
function openTask(taskIndex = null, date = null) {
  const form = document.querySelector("#taskModal form"); form.reset(); editingTaskId = null;
  document.getElementById("taskModalTitle").textContent = "Add Daily Task";
  document.getElementById("taskSaveButton").textContent = "Save Task";
  document.getElementById("fDate").value = date || todayISO();
  if (taskIndex !== null) {
    const task = tasks[taskIndex]; if (!task) return;
    editingTaskId = task.id;
    document.getElementById("taskModalTitle").textContent = "Edit Daily Task";
    document.getElementById("taskSaveButton").textContent = "Update Task";
    document.getElementById("fTask").value = task.task || "";
    document.getElementById("fProject").value = task.project || "";
    document.getElementById("fStatus").value = task.status || "To Do";
    document.getElementById("fPriority").value = task.priority || "Medium";
    document.getElementById("fMember").value = task.member || "";
    document.getElementById("fTicket").value = task.ticket || "";
    document.getElementById("fComment").value = task.comment || "";
    document.getElementById("fDate").value = task.workDate || todayISO();
  }
  document.getElementById("taskModal").classList.add("show");
}
function openTicket() { document.querySelector("#ticketModal form").reset(); document.getElementById("tDate").value = todayISO(); document.getElementById("ticketModal").classList.add("show"); }
function closeModal(id) { document.getElementById(id).classList.remove("show"); }
function saveTask(event) {
  event.preventDefault();
  const data = {
    task: document.getElementById("fTask").value.trim(), project: document.getElementById("fProject").value.trim(),
    status: document.getElementById("fStatus").value, priority: document.getElementById("fPriority").value,
    member: document.getElementById("fMember").value.trim(), comment: document.getElementById("fComment").value.trim(),
    workDate: document.getElementById("fDate").value || todayISO()
  };
  const manualId = document.getElementById("fTicket").value.trim();
  if (editingTaskId) {
    const task = tasks.find(item => item.id === editingTaskId); if (!task) return;
    const oldTicket = getTicket(task.ticket), manualTicket = manualId ? getTicket(manualId) : null;
    const matched = findMatchingTicket(data.task,data.comment,data.project,task.id);
    const chosen = (manualTicket && normalize(manualTicket.project) === normalize(data.project)) ? manualTicket : (matched || (oldTicket && normalize(oldTicket.project) === normalize(data.project) ? oldTicket : null));
    if (oldTicket && (!chosen || chosen.id !== oldTicket.id)) oldTicket.events = (oldTicket.events || []).filter(entry => entry.taskId !== task.id);
    Object.assign(task,data,{ticket:chosen ? chosen.id : ""});
    if (chosen) {
      chosen.events = chosen.events || [];
      const linked = chosen.events.find(entry => entry.taskId === task.id);
      if (linked) Object.assign(linked,{member:data.member,note:data.comment || data.task,date:data.workDate});
      else chosen.events.push({id:makeId("event"),taskId:task.id,member:data.member,type:"Requirement change",note:data.comment || data.task,date:data.workDate});
      chosen.status = data.status;
    } else attachTaskToTicket(task);
    toast("Task updated");
  } else {
    const manualTicket = manualId ? getTicket(manualId) : null;
    const validManual = manualTicket && normalize(manualTicket.project) === normalize(data.project) ? manualTicket : null;
    const matched = validManual || findMatchingTicket(data.task,data.comment,data.project);
    const task = {id:makeId("task"),...data,ticket:""}; tasks.unshift(task); attachTaskToTicket(task,"",matched);
    toast(matched ? `Repeat work added to ${matched.id}` : `Task added with ticket ${task.ticket}`);
  }
  persist(); event.target.reset(); closeModal("taskModal"); editingTaskId = null; renderAll();
}
function attachTaskToTicket(task, manualTicketId = "", existingTicket = null) {
  let ticket = existingTicket || (manualTicketId ? getTicket(manualTicketId) : null);
  if (!ticket) { ticket = {id:nextTicketId(),requirement:task.task,project:task.project,status:task.status,events:[]}; tickets.unshift(ticket); }
  ticket.events = ticket.events || []; ticket.requirement = ticket.requirement || task.task; ticket.project = ticket.project || task.project; ticket.status = task.status; task.ticket = ticket.id;
  ticket.events.push({id:makeId("event"),taskId:task.id,member:task.member,type:ticket.events.length ? "Requirement change" : "Initial work",note:task.comment || task.task,date:task.workDate || todayISO()});
}
function saveTicket(event) {
  event.preventDefault(); const id = document.getElementById("tId").value.trim(), project = document.getElementById("tProject").value.trim();
  let ticket = getTicket(id);
  if (ticket && normalize(ticket.project) !== normalize(project)) { toast("That ticket belongs to a different project"); return; }
  if (!ticket) { ticket = {id,requirement:document.getElementById("tRequirement").value.trim(),project,status:document.getElementById("tStatus").value,events:[]}; tickets.unshift(ticket); }
  ticket.requirement = document.getElementById("tRequirement").value.trim(); ticket.status = document.getElementById("tStatus").value;
  ticket.events = ticket.events || []; ticket.events.push({id:makeId("event"),member:document.getElementById("tMember").value.trim(),type:document.getElementById("tType").value,note:document.getElementById("tNote").value.trim(),date:document.getElementById("tDate").value || todayISO()});
  persist(); event.target.reset(); closeModal("ticketModal"); renderAll(); toast("Work added to ticket");
}
function openHistory(ticketId) {
  const ticket = getTicket(ticketId); if (!ticket) { toast("Ticket not found"); return; }
  const events = ticket.events || [];
  document.getElementById("historyTitle").textContent = `${ticket.id} — ${ticket.requirement}`;
  document.getElementById("historyContent").innerHTML = `<div class="mini" style="margin-bottom:15px">${escapeHTML(ticket.project)} · ${new Set(events.map(entry=>entry.member)).size} people · ${events.length} work entries · ${events.filter(entry=>entry.type === "Fix / Rework").length} rework</div><div class="timeline">${events.map(entry=>`<div class="event"><span class="dot"></span><div class="event-head"><div class="event-title">${escapeHTML(entry.type || "Work update")}</div><div class="mini">${escapeHTML(/^\d{4}-\d{2}-\d{2}$/.test(entry.date || "") ? formatDate(entry.date) : (entry.date || ""))}</div></div><div class="event-meta">${escapeHTML(entry.member || "")}</div><div class="event-note">${escapeHTML(entry.note || "")}</div></div>`).join("")}</div>`;
  document.getElementById("historyModal").classList.add("show");
}
function deleteTask(index) {
  if (!confirm("Delete this task? Its linked work-history entry will also be removed.")) return;
  const [task] = tasks.splice(index,1), ticket = getTicket(task.ticket);
  if (ticket) ticket.events = (ticket.events || []).filter(entry => entry.taskId !== task.id);
  persist(); renderAll(); toast("Task deleted");
}
function dateStatus(date) {
  const holiday = holidays.find(item => item.date === date);
  if (holiday) return {kind:"holiday",label:holiday.name};
  const [year,month,day] = date.split("-").map(Number), weekday = new Date(year,month-1,day).getDay();
  if (weekday === 0) return {kind:"sunday",label:"Sunday off"};
  const count = tasks.filter(task => task.workDate === date).length;
  if (count) return {kind:"has-work",label:`${count} task${count===1?"":"s"}`};
  return {kind:date > todayISO() ? "future" : "no-record",label:date > todayISO() ? "Upcoming" : "No records"};
}
function renderCalendar() {
  const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth();
  document.getElementById("calendarMonthTitle").textContent = calendarMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});
  const firstDay = new Date(year,month,1).getDay(), days = new Date(year,month+1,0).getDate();
  const names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  let html = names.map(name=>`<div class="calendar-weekday">${name}</div>`).join("");
  for (let i=0;i<firstDay;i++) html += `<div></div>`;
  for (let day=1;day<=days;day++) {
    const date = `${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`, status = dateStatus(date), isToday = date === todayISO(), selected = date === selectedCalendarDate;
    const classes = ["calendar-day",status.kind,isToday?"today":"",selected?"selected":""].filter(Boolean).join(" ");
    html += `<button type="button" class="${classes}" data-calendar-date="${date}"><span class="day-number">${day}</span><span class="day-label">${escapeHTML(status.label)}</span></button>`;
  }
  document.getElementById("calendarGrid").innerHTML = html;
  renderSelectedDate();
}
function renderSelectedDate() {
  const date = selectedCalendarDate, status = dateStatus(date), dayTasks = tasks.filter(task=>task.workDate===date);
  const panel = document.getElementById("selectedDatePanel");
  panel.innerHTML = `<div class="section-head"><div><h2>${escapeHTML(formatDate(date))}</h2><div class="mini">${escapeHTML(status.label)}</div></div><button class="btn primary" type="button" data-add-date="${date}">+ Add task for this date</button></div>${dayTasks.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Task</th><th>Project</th><th>Person</th><th>Status</th><th>Ticket</th></tr></thead><tbody>${dayTasks.map(task=>`<tr><td>${escapeHTML(task.task)}</td><td>${escapeHTML(task.project)}</td><td>${escapeHTML(task.member)}</td><td>${escapeHTML(task.status)}</td><td><span class="link" data-history="${escapeHTML(task.ticket)}">${escapeHTML(task.ticket)}</span></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">${status.kind === "sunday" ? "Sunday is a weekly off. No work entry is expected." : status.kind === "holiday" ? `Holiday: ${escapeHTML(status.label)}. No work entry is expected.` : status.kind === "future" ? "This date is in the future. No records yet." : "No task records were added on this working day."}</div>`}`;
}
function renderHolidays() {
  const sorted = [...holidays].sort((a,b)=>a.date.localeCompare(b.date));
  document.getElementById("holidayBody").innerHTML = sorted.length ? sorted.map(item=>`<tr><td><b>${escapeHTML(item.name)}</b></td><td>${escapeHTML(formatDate(item.date))}</td><td>${new Date(...item.date.split("-").map((v,i)=>i===1?Number(v)-1:Number(v))).toLocaleDateString(undefined,{weekday:"long"})}</td><td><button class="btn secondary action-btn" data-edit-holiday="${escapeHTML(item.id)}">Edit</button> <button class="btn secondary action-btn" data-delete-holiday="${escapeHTML(item.id)}">Delete</button></td></tr>`).join("") : `<tr><td colspan="4" class="empty">No holidays added yet.</td></tr>`;
}
function saveHoliday(event) {
  event.preventDefault(); const name=document.getElementById("holidayName").value.trim(), date=document.getElementById("holidayDate").value;
  if (!name || !date) return;
  const existing=holidays.find(item=>item.date===date);
  if (existing) { existing.name=name; toast("Holiday updated for this date"); }
  else { holidays.push({id:makeId("holiday"),name,date}); toast("Holiday added"); }
  persist(); event.target.reset(); renderAll();
}
function toast(message) { const element=document.getElementById("toast"); element.textContent=message; element.classList.add("show"); window.clearTimeout(toast.timer); toast.timer=window.setTimeout(()=>element.classList.remove("show"),2200); }

document.addEventListener("click", event => {
  const history=event.target.closest("[data-history]"); if(history){openHistory(history.dataset.history);return;}
  const edit=event.target.closest("[data-edit]"); if(edit){openTask(Number(edit.dataset.edit));return;}
  const remove=event.target.closest("[data-delete]"); if(remove){deleteTask(Number(remove.dataset.delete));return;}
  const calendarDate=event.target.closest("[data-calendar-date]"); if(calendarDate){selectedCalendarDate=calendarDate.dataset.calendarDate;renderCalendar();return;}
  const addDate=event.target.closest("[data-add-date]"); if(addDate){openTask(null,addDate.dataset.addDate);return;}
  const editHoliday=event.target.closest("[data-edit-holiday]"); if(editHoliday){const item=holidays.find(holiday=>holiday.id===editHoliday.dataset.editHoliday);if(item){const name=prompt("Edit holiday name",item.name);if(name===null)return;const date=prompt("Edit holiday date (YYYY-MM-DD)",item.date);if(date===null)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast("Please use YYYY-MM-DD format");return;}item.name=name.trim()||item.name;item.date=date;persist();renderAll();toast("Holiday updated");}return;}
  const deleteHoliday=event.target.closest("[data-delete-holiday]"); if(deleteHoliday){if(confirm("Delete this holiday?")){holidays=holidays.filter(item=>item.id!==deleteHoliday.dataset.deleteHoliday);persist();renderAll();toast("Holiday deleted");}}
});
document.querySelectorAll(".nav button[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view,button)));
document.getElementById("taskSearch").addEventListener("input",renderTasks);
document.getElementById("taskStatus").addEventListener("change",renderTasks);
document.getElementById("taskPriority").addEventListener("change",renderTasks);
document.getElementById("ticketSearch").addEventListener("input",renderTickets);
document.getElementById("calendarPrev").addEventListener("click",()=>{calendarMonth.setMonth(calendarMonth.getMonth()-1);renderCalendar();});
document.getElementById("calendarNext").addEventListener("click",()=>{calendarMonth.setMonth(calendarMonth.getMonth()+1);renderCalendar();});
document.getElementById("calendarToday").addEventListener("click",()=>{calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);selectedCalendarDate=todayISO();renderCalendar();});
document.getElementById("holidayForm").addEventListener("submit",saveHoliday);
renderAll();
