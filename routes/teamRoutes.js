const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  addTeamMember,
  createTeam,
  getTeam,
  getTeams,
  removeTeamMember,
  updateTeam,
  updateTeamMemberRole,
} = require("../controllers/teamController");

const router = express.Router();

router.use(authMiddleware);
router.get("/", getTeams);
router.post("/", createTeam);
router.get("/:id", getTeam);
router.patch("/:id", updateTeam);
router.post("/:id/members", addTeamMember);
router.patch("/:id/members/:userId", updateTeamMemberRole);
router.delete("/:id/members/:userId", removeTeamMember);

module.exports = router;
