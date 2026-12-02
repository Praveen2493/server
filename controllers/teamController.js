const Team = require("../models/Team");
const User = require("../models/User");

const teamPopulation = (query) => query.populate("members.userId", "name email profileImage");
const isGlobalAdmin = (user) => user.role === "admin";
const memberRole = (team, userId) => team.members.find(
  (member) => String(member.userId?._id || member.userId) === String(userId)
)?.role;

const canManageTeam = (team, user) =>
  isGlobalAdmin(user) || ["owner", "admin"].includes(memberRole(team, user.id));

exports.getTeams = async (req, res) => {
  try {
    const filter = isGlobalAdmin(req.user)
      ? {}
      : { "members.userId": req.user.id };
    const teams = await teamPopulation(Team.find(filter).sort({ name: 1 }));
    const teamsWithPermissions = teams.map((team) => ({
      ...team.toObject(),
      canManage: canManageTeam(team, req.user),
    }));
    res.status(200).json({ success: true, teams: teamsWithPermissions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createTeam = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (!name) {
      return res.status(400).json({ success: false, message: "Team name is required" });
    }

    const team = await Team.create({
      name,
      description: req.body.description || "",
      createdBy: req.user.id,
      members: [{ userId: req.user.id, role: "owner" }],
    });
    res.status(201).json({ success: true, team });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getTeam = async (req, res) => {
  try {
    const team = await teamPopulation(Team.findById(req.params.id));
    if (!team) {
      return res.status(404).json({ success: false, message: "Team not found" });
    }
    if (!isGlobalAdmin(req.user) && !memberRole(team, req.user.id)) {
      return res.status(403).json({ success: false, message: "You are not a member of this team" });
    }
    res.status(200).json({ success: true, team, canManage: canManageTeam(team, req.user) });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateTeam = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ success: false, message: "Team not found" });
    }
    if (!canManageTeam(team, req.user)) {
      return res.status(403).json({ success: false, message: "Only team admins can update this team" });
    }

    if (typeof req.body.name === "string") {
      const name = req.body.name.trim();
      if (!name) {
        return res.status(400).json({ success: false, message: "Team name cannot be empty" });
      }
      team.name = name;
    }
    if (typeof req.body.description === "string") team.description = req.body.description.trim();
    await team.save();
    const updatedTeam = await teamPopulation(Team.findById(team._id));
    res.status(200).json({ success: true, team: updatedTeam });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.addTeamMember = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ success: false, message: "Team not found" });
    }
    if (!canManageTeam(team, req.user)) {
      return res.status(403).json({ success: false, message: "Only team admins can add members" });
    }

    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const user = email ? await User.findOne({ email }).select("name email") : null;
    if (!user) {
      return res.status(404).json({ success: false, message: "No registered user found with that email" });
    }
    if (team.members.some((member) => String(member.userId) === String(user._id))) {
      return res.status(409).json({ success: false, message: "User is already a team member" });
    }

    team.members.push({ userId: user._id, role: "member" });
    await team.save();
    const updatedTeam = await teamPopulation(Team.findById(team._id));
    res.status(201).json({ success: true, team: updatedTeam });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateTeamMemberRole = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ success: false, message: "Team not found" });
    }
    if (!canManageTeam(team, req.user)) {
      return res.status(403).json({ success: false, message: "Only team admins can manage member roles" });
    }
    if (!["admin", "member"].includes(req.body.role)) {
      return res.status(400).json({ success: false, message: "Role must be admin or member" });
    }

    const member = team.members.find((entry) => String(entry.userId) === req.params.userId);
    if (!member) {
      return res.status(404).json({ success: false, message: "Team member not found" });
    }
    if (member.role === "owner") {
      return res.status(400).json({ success: false, message: "The team owner role cannot be changed" });
    }

    member.role = req.body.role;
    await team.save();
    const updatedTeam = await teamPopulation(Team.findById(team._id));
    res.status(200).json({ success: true, team: updatedTeam });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.removeTeamMember = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ success: false, message: "Team not found" });
    }
    if (!canManageTeam(team, req.user)) {
      return res.status(403).json({ success: false, message: "Only team admins can remove members" });
    }
    const member = team.members.find((entry) => String(entry.userId) === req.params.userId);
    if (!member) {
      return res.status(404).json({ success: false, message: "Team member not found" });
    }
    if (member.role === "owner") {
      return res.status(400).json({ success: false, message: "The team owner cannot be removed" });
    }

    team.members = team.members.filter((entry) => String(entry.userId) !== req.params.userId);
    await team.save();
    const updatedTeam = await teamPopulation(Team.findById(team._id));
    res.status(200).json({ success: true, team: updatedTeam });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
