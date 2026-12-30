const router = require("express").Router();
const { protect } = require("../middleware/auth");
const { upload } = require("../middleware/upload");
const controller = require("../controllers/workController");
router.use(protect);
router.post("/tasks", controller.createTask);
router.get("/projects/:projectId/tasks", controller.listTasks);
router.put("/tasks/:taskId", controller.updateTask);
router.delete("/tasks/:taskId", controller.deleteTask);
router.post("/milestones", controller.createMilestone);
router.get("/projects/:projectId/milestones", controller.listMilestones);
router.put("/milestones/:milestoneId", controller.updateMilestone);
router.post("/contributions", (req, res, next) => {
  upload.single("evidence")(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    next();
  });
}, controller.createContribution);
router.get("/projects/:projectId/contributions", controller.listContributions);
router.patch("/contributions/:contributionId/review", controller.reviewContribution);
router.get("/contributions/:contributionId/evidence", controller.downloadEvidence);
router.get("/projects/:projectId/activities", controller.activities);
router.get("/projects/:projectId/analytics", controller.analytics);
module.exports = router;
