const Project = require("../models/Project");
const Team = require("../models/Team");
const Activity = require("../models/Activity");
const { asyncHandler } = require("../middleware/errors");

async function log(project, actor, action, summary, entityType = "project", entityId = null) {
  await Activity.create({ project, actor, action, summary, entityType, entityId });
}

const createProject = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const teamId = req.body.teamId;
  if (!name || !teamId) return res.status(400).json({ message: "Project name and team are required." });
  const team = await Team.findById(teamId);
  if (!team || !team.members.some((m) => m.user.equals(req.user._id))) return res.status(403).json({ message: "You must belong to this team." });
  const project = await Project.create({
    name, description: req.body.description || "", team: team._id,
    owner: req.user._id, deadline: req.body.deadline || null,
    status: req.body.status || "planning"
  });
  await log(project._id, req.user._id, "project.created", `Created project "${project.name}".`);
  await project.populate([{ path: "team", populate: { path: "members.user", select: "name email" } }, { path: "owner", select: "name email" }]);
  res.status(201).json({ project });
});

const listProjects = asyncHandler(async (req, res) => {
  const teams = await Team.find({ "members.user": req.user._id }).select("_id");
  const ids = teams.map((team) => team._id);
  const projects = await Project.find({ team: { $in: ids } })
    .populate({ path: "team", populate: { path: "members.user", select: "name email" } })
    .populate("owner", "name email")
    .sort({ updatedAt: -1 });
  res.json({ projects });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId).populate("team");
  if (!project) return res.status(404).json({ message: "Project not found." });
  if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the project owner can edit it." });
  const allowed = ["name", "description", "deadline", "status"];
  for (const key of allowed) if (req.body[key] !== undefined) project[key] = req.body[key] || (key === "deadline" ? null : req.body[key]);
  await project.save();
  await log(project._id, req.user._id, "project.updated", `Updated project "${project.name}".`);
  res.json({ project });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId);
  if (!project) return res.status(404).json({ message: "Project not found." });
  if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the project owner can delete it." });
  await Project.deleteOne({ _id: project._id });
  await Promise.all([
    require("../models/Task").deleteMany({ project: project._id }),
    require("../models/Milestone").deleteMany({ project: project._id }),
    require("../models/Contribution").deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id })
  ]);
  res.json({ message: "Project and its related records were deleted." });
});

module.exports = { createProject, listProjects, updateProject, deleteProject };
