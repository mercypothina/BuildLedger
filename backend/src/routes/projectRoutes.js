const router = require("express").Router();
const { protect } = require("../middleware/auth");
const controller = require("../controllers/projectController");
router.use(protect);
router.post("/", controller.createProject);
router.get("/", controller.listProjects);
router.put("/:projectId", controller.updateProject);
router.delete("/:projectId", controller.deleteProject);
module.exports = router;
