import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity as ActivityIcon, BarChart3, CheckCircle2, Circle, ClipboardList, FileUp, Flag, FolderKanban, LogOut, Plus, RefreshCw, ShieldCheck, Users, X } from "lucide-react";
import api from "../services/api";

const empty = { name: "", description: "", deadline: "" };
const dateLabel = (value) => value ? new Date(value).toLocaleDateString() : "No deadline";

export default function Workspace() {
  const user = JSON.parse(localStorage.getItem("buildledger_user") || "{}");
  const [teams, setTeams] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [tab, setTab] = useState("Overview");
  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [teamForm, setTeamForm] = useState({ name: "", description: "" });
  const [projectForm, setProjectForm] = useState({ ...empty, teamId: "" });
  const [memberEmail, setMemberEmail] = useState("");
  const [taskForm, setTaskForm] = useState({ title: "", description: "", assignee: "", priority: "medium", deadline: "" });
  const [milestoneForm, setMilestoneForm] = useState({ title: "", description: "", dueDate: "" });
  const [contributionForm, setContributionForm] = useState({ title: "", description: "", taskId: "", evidence: null });

  const project = projects.find((p) => p._id === projectId);
  const isOwner = String(project?.owner?._id || project?.owner || "") === String(user.id || "");
  const team = project?.team;

  const loadBase = useCallback(async () => {
    const [teamRes, projectRes] = await Promise.all([api.get("/teams"), api.get("/projects")]);
    setTeams(teamRes.data.teams || []);
    setProjects(projectRes.data.projects || []);
    const current = projectRes.data.projects || [];
    setProjectId((old) => current.some((p) => p._id === old) ? old : (current[0]?._id || ""));
  }, []);

  const loadProject = useCallback(async (id) => {
    if (!id) { setTasks([]); setMilestones([]); setContributions([]); setActivities([]); setAnalytics(null); return; }
    const endpoints = [
      `/work/projects/${id}/tasks`, `/work/projects/${id}/milestones`,
      `/work/projects/${id}/contributions`, `/work/projects/${id}/activities`,
      `/work/projects/${id}/analytics`
    ];
    const results = await Promise.all(endpoints.map((url) => api.get(url)));
    setTasks(results[0].data.tasks || []);
    setMilestones(results[1].data.milestones || []);
    setContributions(results[2].data.contributions || []);
    setActivities(results[3].data.activities || []);
    setAnalytics(results[4].data.analytics || null);
  }, []);

  useEffect(() => { loadBase().catch((e) => setMessage(e.response?.data?.message || "Could not load your workspace.")); }, [loadBase]);
  useEffect(() => { loadProject(projectId).catch((e) => setMessage(e.response?.data?.message || "Could not load project data.")); }, [projectId, loadProject]);

  async function run(action, success) {
    setBusy(true); setMessage("");
    try { await action(); await loadBase(); if (projectId) await loadProject(projectId); setMessage(success); }
    catch (e) { setMessage(e.response?.data?.message || "The action could not be completed."); }
    finally { setBusy(false); }
  }

  async function createTeam(e) {
    e.preventDefault();
    await run(async () => { await api.post("/teams", teamForm); setTeamForm({ name: "", description: "" }); }, "Team created.");
  }
  async function createProject(e) {
    e.preventDefault();
    await run(async () => { const { data } = await api.post("/projects", projectForm); setProjectForm({ ...empty, teamId: "" }); setProjectId(data.project._id); }, "Project created.");
  }
  async function addMember(e) {
    e.preventDefault();
    await run(async () => { await api.post(`/teams/${team._id}/members`, { email: memberEmail }); setMemberEmail(""); }, "Team member added.");
  }
  async function createTask(e) {
    e.preventDefault();
    await run(async () => { await api.post("/work/tasks", { ...taskForm, projectId, deadline: taskForm.deadline || null, assignee: taskForm.assignee || null }); setTaskForm({ title: "", description: "", assignee: "", priority: "medium", deadline: "" }); }, "Task created.");
  }
  async function changeTask(task, patch) {
    await run(async () => { await api.put(`/work/tasks/${task._id}`, patch); }, "Task updated.");
  }
  async function createMilestone(e) {
    e.preventDefault();
    await run(async () => { await api.post("/work/milestones", { ...milestoneForm, projectId, dueDate: milestoneForm.dueDate || null }); setMilestoneForm({ title: "", description: "", dueDate: "" }); }, "Milestone created.");
  }
  async function changeMilestone(milestone, status) {
    await run(async () => { await api.put(`/work/milestones/${milestone._id}`, { status }); }, "Milestone updated.");
  }
  async function submitContribution(e) {
    e.preventDefault();
    await run(async () => {
      const body = new FormData();
      body.append("projectId", projectId);
      body.append("title", contributionForm.title);
      body.append("description", contributionForm.description);
      if (contributionForm.taskId) body.append("taskId", contributionForm.taskId);
      body.append("evidence", contributionForm.evidence);
      await api.post("/work/contributions", body);
      setContributionForm({ title: "", description: "", taskId: "", evidence: null });
      e.target.reset();
    }, "Contribution submitted for review.");
  }
  async function review(contribution, reviewStatus) {
    await run(async () => { await api.patch(`/work/contributions/${contribution._id}/review`, { reviewStatus }); }, "Review saved.");
  }
  async function downloadEvidence(contribution) {
    try {
      const { data } = await api.get(`/work/contributions/${contribution._id}/evidence`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = contribution.evidence.originalName; anchor.click();
      URL.revokeObjectURL(url);
    } catch (e) { setMessage(e.response?.data?.message || "Evidence download failed."); }
  }
  function logout() {
    localStorage.removeItem("buildledger_token");
    localStorage.removeItem("buildledger_user");
    window.location.href = "/login";
  }

  const progress = analytics?.totalTasks ? Math.round((analytics.completedTasks / analytics.totalTasks) * 100) : 0;
  const tabs = [
    ["Overview", FolderKanban], ["Tasks", ClipboardList], ["Milestones", Flag],
    ["Contributions", ShieldCheck], ["Activity", ActivityIcon], ["Analytics", BarChart3]
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><FolderKanban size={23}/> BuildLedger</div>
        <div className="side-label">WORKSPACE</div>
        <button className="side-link selected"><FolderKanban size={17}/> Projects</button>
        <div className="side-label">CURRENT PROJECT</div>
        {tabs.map(([label, Icon]) => <button key={label} className={`side-link ${tab === label ? "selected" : ""}`} onClick={() => setTab(label)} disabled={!project}><Icon size={17}/>{label}</button>)}
        <div className="sidebar-bottom">
          <div className="user-chip"><div className="avatar">{(user.name || "U").slice(0, 1).toUpperCase()}</div><div><strong>{user.name || "Member"}</strong><small>{user.email}</small></div></div>
          <button className="side-link" onClick={logout}><LogOut size={17}/> Sign out</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><span className="eyebrow">TEAM PROJECT MANAGEMENT</span><h1>{project?.name || "Your workspace"}</h1></div>
          <div className="top-actions">
            <select value={projectId} onChange={(e) => { setProjectId(e.target.value); setTab("Overview"); }} aria-label="Select project">
              <option value="">Select a project</option>
              {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
            <button className="icon-button" onClick={() => { loadBase(); if (projectId) loadProject(projectId); }} title="Refresh"><RefreshCw size={17}/></button>
          </div>
        </header>

        {message && <div className="notice"><span>{message}</span><button onClick={() => setMessage("")}><X size={16}/></button></div>}

        {!project && <section className="setup-grid">
          <div className="panel"><div className="panel-heading"><div><span className="eyebrow">GET ORGANIZED</span><h2>Create a team</h2></div><Users/></div>
            <form className="stack-form" onSubmit={createTeam}>
              <label>Team name<input value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} required placeholder="e.g. Product team"/></label>
              <label>Description<textarea value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} placeholder="What does this team work on?"/></label>
              <button className="primary" disabled={busy}><Plus size={16}/> Create team</button>
            </form>
          </div>
          <div className="panel"><div className="panel-heading"><div><span className="eyebrow">START BUILDING</span><h2>Create a project</h2></div><FolderKanban/></div>
            <form className="stack-form" onSubmit={createProject}>
              <label>Project name<input value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} required placeholder="Project name"/></label>
              <label>Team<select value={projectForm.teamId} onChange={(e) => setProjectForm({ ...projectForm, teamId: e.target.value })} required><option value="">Choose a team</option>{teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select></label>
              <label>Description<textarea value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} placeholder="Project purpose and scope"/></label>
              <label>Deadline<input type="date" value={projectForm.deadline} onChange={(e) => setProjectForm({ ...projectForm, deadline: e.target.value })}/></label>
              <button className="primary" disabled={busy || !teams.length}><Plus size={16}/> Create project</button>
              {!teams.length && <small className="muted">Create a team first to start a project.</small>}
            </form>
          </div>
          <div className="panel wide-panel"><h2>Your teams</h2>{teams.length ? teams.map((t) => <div className="list-row" key={t._id}><div><strong>{t.name}</strong><small>{t.members.length} members · {t.description || "No description"}</small></div><span className="status-pill">Team</span></div>) : <p className="muted">No teams yet. Create your first team above.</p>}</div>
        </section>}

        {project && <div className="content-wrap">
          {tab === "Overview" && <section className="view">
            <div className="welcome-row"><div><span className="eyebrow">PROJECT OVERVIEW</span><h2>Progress at a glance</h2><p className="muted">{project.description || "Track delivery, ownership and evidence-backed work in one place."}</p></div><span className={`status-pill ${project.status}`}>{project.status}</span></div>
            <div className="metric-grid">
              <Metric label="Total tasks" value={analytics?.totalTasks ?? 0} icon={<ClipboardList/>}/>
              <Metric label="Completed" value={analytics?.completedTasks ?? 0} icon={<CheckCircle2/>}/>
              <Metric label="Milestones" value={analytics?.totalMilestones ?? 0} icon={<Flag/>}/>
              <Metric label="Contributions" value={analytics?.totalContributions ?? 0} icon={<ShieldCheck/>}/>
            </div>
            <div className="two-col">
              <div className="panel"><div className="panel-heading"><h3>Delivery progress</h3><strong>{progress}%</strong></div><div className="progress-track"><span style={{ width: `${progress}%` }}/></div><p className="muted">{analytics?.completedTasks ?? 0} completed out of {analytics?.totalTasks ?? 0} tasks.</p><div className="split-stats"><span>In progress <b>{analytics?.activeTasks ?? 0}</b></span><span>To do <b>{analytics?.todoTasks ?? 0}</b></span></div></div>
              <div className="panel"><div className="panel-heading"><h3>Project details</h3><span className="status-pill">{project.status}</span></div><p><small className="muted">Team</small><br/><strong>{team?.name}</strong></p><p><small className="muted">Project owner</small><br/><strong>{project.owner?.name || "Project owner"}</strong></p><p><small className="muted">Deadline</small><br/><strong>{dateLabel(project.deadline)}</strong></p></div>
            </div>
            <div className="panel"><div className="panel-heading"><h3>Team members</h3><span className="muted">{team?.members?.length || 0} people</span></div>
              <div className="member-list">{(team?.members || []).map((m) => <div className="member-item" key={m.user?._id || m.user}><div className="avatar">{(m.user?.name || "M").slice(0,1).toUpperCase()}</div><div><strong>{m.user?.name || "Member"}</strong><small>{m.user?.email}</small></div><span className="muted">{m.role}</span></div>)}</div>
              {team && String(team.owner?._id || team.owner) === String(user.id) && <form className="inline-form" onSubmit={addMember}><input type="email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder="Add existing verified user's email" required/><button className="primary" disabled={busy}>Add member</button></form>}
              <small className="muted">Members must already have a verified BuildLedger account. Team invitations by email are not included in this version.</small>
            </div>
          </section>}

          {tab === "Tasks" && <section className="view">
            <div className="welcome-row"><div><span className="eyebrow">EXECUTION</span><h2>Task board</h2><p className="muted">Assign ownership and keep task status current.</p></div></div>
            <div className="panel"><h3>Create a task</h3><form className="form-grid" onSubmit={createTask}>
              <label>Task title<input value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} required/></label>
              <label>Assignee<select value={taskForm.assignee} onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}><option value="">Unassigned</option>{(team?.members || []).map((m) => <option key={m.user?._id} value={m.user?._id}>{m.user?.name}</option>)}</select></label>
              <label>Priority<select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option><option>urgent</option></select></label>
              <label>Deadline<input type="date" value={taskForm.deadline} onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}/></label>
              <label className="span-all">Description<textarea value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}/></label>
              <button className="primary" disabled={busy}><Plus size={16}/> Add task</button>
            </form></div>
            <div className="task-list">{tasks.map((task) => <article className="task-card" key={task._id}>
              <div className="task-main"><button className="check-button" title="Mark completed" onClick={() => changeTask(task, { status: task.status === "completed" ? "todo" : "completed" })}>{task.status === "completed" ? <CheckCircle2/> : <Circle/>}</button><div><strong className={task.status === "completed" ? "done" : ""}>{task.title}</strong><p>{task.description || "No description"}</p><small>Assigned to: {task.assignee?.name || "Unassigned"} · Due: {dateLabel(task.deadline)}</small></div></div>
              <div className="task-actions"><span className={`priority ${task.priority}`}>{task.priority}</span><select value={task.status} onChange={(e) => changeTask(task, { status: e.target.value })}><option value="todo">To do</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select></div>
            </article>)}{!tasks.length && <Empty text="No tasks created yet."/>}</div>
          </section>}

          {tab === "Milestones" && <section className="view">
            <div className="welcome-row"><div><span className="eyebrow">DELIVERY CHECKPOINTS</span><h2>Milestones</h2><p className="muted">Define meaningful checkpoints for project delivery.</p></div></div>
            <div className="panel"><form className="form-grid" onSubmit={createMilestone}>
              <label>Milestone title<input value={milestoneForm.title} onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })} required/></label>
              <label>Due date<input type="date" value={milestoneForm.dueDate} onChange={(e) => setMilestoneForm({ ...milestoneForm, dueDate: e.target.value })}/></label>
              <label className="span-all">Description<textarea value={milestoneForm.description} onChange={(e) => setMilestoneForm({ ...milestoneForm, description: e.target.value })}/></label>
              <button className="primary" disabled={busy}><Plus size={16}/> Add milestone</button>
            </form></div>
            <div className="milestone-list">{milestones.map((m) => <article className="milestone-card" key={m._id}><div className="milestone-mark"><Flag size={18}/></div><div className="grow"><strong>{m.title}</strong><p>{m.description || "No description"}</p><small>Due {dateLabel(m.dueDate)}</small></div><select value={m.status} onChange={(e) => changeMilestone(m, e.target.value)}><option value="upcoming">Upcoming</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select></article>)}{!milestones.length && <Empty text="No milestones defined yet."/>}</div>
          </section>}

          {tab === "Contributions" && <section className="view">
            <div className="welcome-row"><div><span className="eyebrow">EVIDENCE-BASED WORK RECORD</span><h2>Contributions</h2><p className="muted">Submit work with supporting evidence for transparent review.</p></div></div>
            <div className="panel"><form className="form-grid" onSubmit={submitContribution}>
              <label>Contribution title<input value={contributionForm.title} onChange={(e) => setContributionForm({ ...contributionForm, title: e.target.value })} required/></label>
              <label>Related task<select value={contributionForm.taskId} onChange={(e) => setContributionForm({ ...contributionForm, taskId: e.target.value })}><option value="">Not linked to a task</option>{tasks.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}</select></label>
              <label className="span-all">What did you complete?<textarea value={contributionForm.description} onChange={(e) => setContributionForm({ ...contributionForm, description: e.target.value })} required/></label>
              <label className="span-all file-field"><FileUp size={18}/> Evidence file (PDF, JPG, PNG, WEBP or TXT; up to 5 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" onChange={(e) => setContributionForm({ ...contributionForm, evidence: e.target.files?.[0] || null })} required/></label>
              <button className="primary" disabled={busy || !contributionForm.evidence}><FileUp size={16}/> Submit contribution</button>
            </form></div>
            <div className="contribution-list">{contributions.map((c) => <article className="contribution-card" key={c._id}><div className="grow"><div className="row-title"><strong>{c.title}</strong><span className={`status-pill ${c.reviewStatus}`}>{c.reviewStatus}</span></div><p>{c.description}</p><small>Submitted by {c.user?.name || "Member"} · {new Date(c.createdAt).toLocaleString()}</small>{c.reviewNote && <p className="review-note">Review note: {c.reviewNote}</p>}</div><div className="contribution-actions"><button className="secondary" onClick={() => downloadEvidence(c)}>View evidence</button>{isOwner && c.reviewStatus === "pending" && <><button className="approve" onClick={() => review(c, "approved")}>Approve</button><button className="reject" onClick={() => review(c, "rejected")}>Reject</button></>}</div></article>)}{!contributions.length && <Empty text="No contributions submitted yet."/>}</div>
          </section>}

          {tab === "Activity" && <section className="view"><div className="welcome-row"><div><span className="eyebrow">AUDIT TRAIL</span><h2>Project activity</h2><p className="muted">A chronological record of meaningful project changes.</p></div></div><div className="panel timeline">{activities.map((a) => <div className="timeline-item" key={a._id}><span className="timeline-dot"/><div><strong>{a.summary}</strong><p>{a.actor?.name || "Team member"} · {new Date(a.createdAt).toLocaleString()}</p></div></div>)}{!activities.length && <Empty text="Activity will appear here as the team works."/>}</div></section>}

          {tab === "Analytics" && <section className="view"><div className="welcome-row"><div><span className="eyebrow">PROJECT INSIGHTS</span><h2>Contribution analytics</h2><p className="muted">Understand execution progress and reviewed contributions.</p></div></div><div className="metric-grid"><Metric label="Tasks completed" value={analytics?.completedTasks ?? 0}/><Metric label="Milestones completed" value={analytics?.completedMilestones ?? 0}/><Metric label="Contributions approved" value={analytics?.approvedContributions ?? 0}/><Metric label="Total submissions" value={analytics?.totalContributions ?? 0}/></div><div className="panel"><h3>Contribution by member</h3>{(analytics?.byMember || []).map((m) => <div className="list-row" key={m._id}><div><strong>{m.name}</strong><small>{m.approved} approved of {m.submissions} submissions</small></div><strong>{m.submissions}</strong></div>)}{!analytics?.byMember?.length && <Empty text="Member analytics will appear after contributions are submitted."/>}</div></section>}
        </div>}
      </main>
    </div>
  );
}

function Metric({ label, value, icon }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span>{icon}</div><strong>{value}</strong></div>;
}
function Empty({ text }) { return <div className="empty-state">{text}</div>; }
