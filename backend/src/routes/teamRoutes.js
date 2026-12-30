const router = require("express").Router();
const { protect } = require("../middleware/auth");
const controller = require("../controllers/teamController");
router.use(protect);
router.post("/", controller.createTeam);
router.get("/", controller.listTeams);
router.post("/:teamId/members", controller.addMember);
router.delete("/:teamId/members/:userId", controller.removeMember);
module.exports = router;
