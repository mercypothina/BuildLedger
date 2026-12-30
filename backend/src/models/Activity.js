const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true, maxlength: 80 },
  summary: { type: String, required: true, maxlength: 300 },
  entityType: { type: String, enum: ["project", "task", "milestone", "contribution"], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null }
}, { timestamps: true });

module.exports = mongoose.model("Activity", activitySchema);
