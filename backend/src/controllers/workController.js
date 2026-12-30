const path = require("path");
const fs = require("fs");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Milestone = require("../models/Milestone");
const Contribution = require("../models/Contribution");
const Activity = require("../models/Activity");
const { uploadDir } = require("../middleware/upload");
const { asyncHandler } = require("../middleware/errors");

async function access(projectId, userId) {
  const project = await Project.findById(projectId).populate("team");
  if (!project) return null;
  const isMember = project.team.members.some((m) => m.user.equals(userId));
  return isMember ? project : null;
}
async function record(projectId, actor, action, summary, entityType, entityId) {
  await Activity.create({ project: projectId, actor, action, summary, entityType, entityId });
}

const createTask = asyncHandler(async (req, res) => {
  const { projectId, title, description, assignee, priority, deadline } = req.body;
  if (!title || !projectId) return res.status(400).json({ message: "Project and task title are required." });
  const project = await access(projectId, req.user._id);
  if (!project) return res.status(403).json({ message: "You do not have access to this project." });
  if (assignee && !project.team.members.some((m) => m.user.equals(assignee))) return res.status(400).json({ message: "Assignee must be a member of this team." });
  const task = await Task.create({ project: projectId, title, description, assignee: assignee || null, createdBy: req.user._id, priority, deadline: deadline || null });
  await record(projectId, req.user._id, "task.created", `Created task "${task.title}".`, "task", task._id);
  await task.populate([{ path: "assignee", select: "name email" }, { path: "createdBy", select: "name email" }]);
  res.status(201).json({ task });
});

const listTasks = asyncHandler(async (req, res) => {
  if (!await access(req.params.projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const tasks = await Task.find({ project: req.params.projectId }).populate("assignee", "name email").populate("createdBy", "name email").sort({ createdAt: -1 });
  res.json({ tasks });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) return res.status(404).json({ message: "Task not found." });
  const project = await access(task.project, req.user._id);
  if (!project) return res.status(403).json({ message: "You do not have access to this task." });
  if (req.body.assignee !== undefined) {
    if (req.body.assignee && !project.team.members.some((m) => m.user.equals(req.body.assignee))) return res.status(400).json({ message: "Assignee must belong to this team." });
    task.assignee = req.body.assignee || null;
  }
  for (const key of ["title", "description", "priority", "status", "deadline"]) {
    if (req.body[key] !== undefined) task[key] = key === "deadline" && !req.body[key] ? null : req.body[key];
  }
  await task.save();
  await record(task.project, req.user._id, "task.updated", `Updated task "${task.title}".`, "task", task._id);
  await task.populate("assignee", "name email");
  res.json({ task });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) return res.status(404).json({ message: "Task not found." });
  const project = await access(task.project, req.user._id);
  if (!project) return res.status(403).json({ message: "You do not have access to this task." });
  if (!task.createdBy.equals(req.user._id) && !project.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the task creator or project owner can delete it." });
  await Task.deleteOne({ _id: task._id });
  await record(task.project, req.user._id, "task.deleted", `Deleted task "${task.title}".`, "task", task._id);
  res.json({ message: "Task deleted." });
});

const createMilestone = asyncHandler(async (req, res) => {
  const { projectId, title, description, dueDate } = req.body;
  if (!projectId || !title) return res.status(400).json({ message: "Project and milestone title are required." });
  if (!await access(projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const milestone = await Milestone.create({ project: projectId, title, description, dueDate: dueDate || null, createdBy: req.user._id });
  await record(projectId, req.user._id, "milestone.created", `Created milestone "${title}".`, "milestone", milestone._id);
  res.status(201).json({ milestone });
});

const listMilestones = asyncHandler(async (req, res) => {
  if (!await access(req.params.projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const milestones = await Milestone.find({ project: req.params.projectId }).populate("createdBy", "name").sort({ dueDate: 1 });
  res.json({ milestones });
});

const updateMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.milestoneId);
  if (!milestone) return res.status(404).json({ message: "Milestone not found." });
  if (!await access(milestone.project, req.user._id)) return res.status(403).json({ message: "You do not have access to this milestone." });
  for (const key of ["title", "description", "status", "dueDate"]) if (req.body[key] !== undefined) milestone[key] = key === "dueDate" && !req.body[key] ? null : req.body[key];
  await milestone.save();
  await record(milestone.project, req.user._id, "milestone.updated", `Updated milestone "${milestone.title}".`, "milestone", milestone._id);
  res.json({ milestone });
});

const createContribution = asyncHandler(async (req, res) => {
  const { projectId, title, description, taskId } = req.body;
  if (!projectId || !title || !description || !req.file) return res.status(400).json({ message: "Project, title, description and evidence file are required." });
  if (!await access(projectId, req.user._id)) {
    fs.unlink(req.file.path, () => {});
    return res.status(403).json({ message: "You do not have access to this project." });
  }
  if (taskId) {
    const task = await Task.findOne({ _id: taskId, project: projectId });
    if (!task) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ message: "The selected task does not belong to this project." });
    }
  }
  const contribution = await Contribution.create({
    project: projectId, user: req.user._id, task: taskId || null, title, description,
    evidence: { storedName: path.basename(req.file.filename), originalName: path.basename(req.file.originalname), mimeType: req.file.mimetype, size: req.file.size }
  });
  await record(projectId, req.user._id, "contribution.submitted", `Submitted contribution "${title}".`, "contribution", contribution._id);
  res.status(201).json({ contribution, message: "Contribution submitted for review." });
});

const listContributions = asyncHandler(async (req, res) => {
  if (!await access(req.params.projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const contributions = await Contribution.find({ project: req.params.projectId })
    .populate("user", "name email").populate("task", "title").populate("reviewedBy", "name")
    .sort({ createdAt: -1 });
  res.json({ contributions });
});

const reviewContribution = asyncHandler(async (req, res) => {
  const contribution = await Contribution.findById(req.params.contributionId);
  if (!contribution) return res.status(404).json({ message: "Contribution not found." });
  const project = await Project.findById(contribution.project);
  if (!project || !project.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the project owner can review contributions." });
  if (!["approved", "rejected"].includes(req.body.reviewStatus)) return res.status(400).json({ message: "Choose approved or rejected." });
  contribution.reviewStatus = req.body.reviewStatus;
  contribution.reviewNote = String(req.body.reviewNote || "").slice(0, 500);
  contribution.reviewedBy = req.user._id;
  contribution.reviewedAt = new Date();
  await contribution.save();
  await record(contribution.project, req.user._id, "contribution.reviewed", `${contribution.reviewStatus} contribution "${contribution.title}".`, "contribution", contribution._id);
  res.json({ contribution, message: "Contribution review saved." });
});

const downloadEvidence = asyncHandler(async (req, res) => {
  const contribution = await Contribution.findById(req.params.contributionId);
  if (!contribution) return res.status(404).json({ message: "Evidence not found." });
  if (!await access(contribution.project, req.user._id)) return res.status(403).json({ message: "You do not have access to this evidence." });
  const filePath = path.resolve(uploadDir, contribution.evidence.storedName);
  if (!filePath.startsWith(uploadDir + path.sep) || !fs.existsSync(filePath)) return res.status(404).json({ message: "Evidence file is unavailable." });
  res.download(filePath, contribution.evidence.originalName);
});

const activities = asyncHandler(async (req, res) => {
  if (!await access(req.params.projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const items = await Activity.find({ project: req.params.projectId }).populate("actor", "name").sort({ createdAt: -1 }).limit(100);
  res.json({ activities: items });
});

const analytics = asyncHandler(async (req, res) => {
  if (!await access(req.params.projectId, req.user._id)) return res.status(403).json({ message: "You do not have access to this project." });
  const projectId = req.params.projectId;
  const [totalTasks, completedTasks, activeTasks, todoTasks, totalMilestones, completedMilestones, totalContributions, approvedContributions, byMember] = await Promise.all([
    Task.countDocuments({ project: projectId }),
    Task.countDocuments({ project: projectId, status: "completed" }),
    Task.countDocuments({ project: projectId, status: "in-progress" }),
    Task.countDocuments({ project: projectId, status: "todo" }),
    Milestone.countDocuments({ project: projectId }),
    Milestone.countDocuments({ project: projectId, status: "completed" }),
    Contribution.countDocuments({ project: projectId }),
    Contribution.countDocuments({ project: projectId, reviewStatus: "approved" }),
    Contribution.aggregate([
      { $match: { project: new (require("mongoose").Types.ObjectId)(projectId) } },
      { $group: { _id: "$user", submissions: { $sum: 1 }, approved: { $sum: { $cond: [{ $eq: ["$reviewStatus", "approved"] }, 1, 0] } } } },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "person" } },
      { $unwind: "$person" },
      { $project: { name: "$person.name", submissions: 1, approved: 1 } },
      { $sort: { submissions: -1 } }
    ])
  ]);
  res.json({ analytics: { totalTasks, completedTasks, activeTasks, todoTasks, totalMilestones, completedMilestones, totalContributions, approvedContributions, byMember } });
});

module.exports = {
  createTask, listTasks, updateTask, deleteTask,
  createMilestone, listMilestones, updateMilestone,
  createContribution, listContributions, reviewContribution,
  downloadEvidence, activities, analytics
};
