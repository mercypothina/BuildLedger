const Team = require("../models/Team");
const User = require("../models/User");
const { asyncHandler } = require("../middleware/errors");

const createTeam = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ message: "Team name is required." });
  const team = await Team.create({
    name,
    description: req.body.description || "",
    owner: req.user._id,
    members: [{ user: req.user._id, role: "owner" }]
  });
  res.status(201).json({ team });
});

const listTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ "members.user": req.user._id })
    .populate("owner", "name email")
    .populate("members.user", "name email")
    .sort({ updatedAt: -1 });
  res.json({ teams });
});

const addMember = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.teamId);
  if (!team) return res.status(404).json({ message: "Team not found." });
  if (!team.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the team owner can add members." });

  const email = String(req.body.email || "").trim().toLowerCase();
  const member = await User.findOne({ email, emailVerified: true });
  if (!member) return res.status(404).json({ message: "No verified BuildLedger account exists for that email." });
  if (team.members.some((entry) => entry.user.equals(member._id))) {
    return res.status(409).json({ message: "This person is already a team member." });
  }
  team.members.push({ user: member._id, role: "member" });
  await team.save();
  await team.populate("members.user", "name email");
  res.json({ team, message: "Member added successfully." });
});

const removeMember = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.teamId);
  if (!team) return res.status(404).json({ message: "Team not found." });
  if (!team.owner.equals(req.user._id)) return res.status(403).json({ message: "Only the team owner can remove members." });
  if (String(req.params.userId) === String(team.owner)) return res.status(400).json({ message: "The owner cannot be removed." });
  team.members = team.members.filter((entry) => String(entry.user) !== req.params.userId);
  await team.save();
  res.json({ message: "Member removed." });
});

module.exports = { createTeam, listTeams, addMember, removeMember };
