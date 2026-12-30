const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  deadline: { type: Date, default: null },
  status: { type: String, enum: ["planning", "active", "on-hold", "completed"], default: "planning" }
}, { timestamps: true });

module.exports = mongoose.model("Project", projectSchema);
