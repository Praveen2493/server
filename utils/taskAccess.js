const mongoose = require("mongoose");
const Team = require("../models/Team");

const getTaskAccessFilter = async (user) => {
  if (user.role === "admin") return {};

  const userId = new mongoose.Types.ObjectId(user.id);
  const teams = await Team.find({ "members.userId": userId }).select("_id");
  return {
    $or: [
      {
        teamId: null,
        $or: [
          { createdBy: userId },
          { assignedTo: userId },
        ],
      },
      { "sharedWith.userId": userId },
      { teamId: { $in: teams.map((team) => team._id) } },
    ],
  };
};

const userIdOf = (value) => String(value?._id || value);

const getTeamRole = async (task, user) => {
  if (!task.teamId) return null;
  const team = await Team.findOne({
    _id: task.teamId?._id || task.teamId,
    "members.userId": user.id,
  }).select("members");
  return team?.members.find((member) => String(member.userId) === String(user.id))?.role || null;
};

const canViewTask = async (task, user) => {
  const userId = String(user.id);
  if (user.role === "admin") return true;
  const isShared = (task.sharedWith || []).some((share) => userIdOf(share.userId) === userId);
  if (task.teamId) {
    return Boolean(await getTeamRole(task, user)) || isShared;
  }
  return userIdOf(task.createdBy) === userId ||
    userIdOf(task.assignedTo) === userId ||
    isShared;
};

const canEditTask = async (task, user) => {
  const userId = String(user.id);
  if (user.role === "admin") return true;
  const hasEditShare = (task.sharedWith || []).some(
    (share) => userIdOf(share.userId) === userId && share.permission === "edit"
  );
  if (task.teamId) {
    const role = await getTeamRole(task, user);
    return Boolean(role && (
      userIdOf(task.createdBy) === userId ||
      userIdOf(task.assignedTo) === userId ||
      hasEditShare ||
      ["owner", "admin"].includes(role)
    )) || hasEditShare;
  }
  return userIdOf(task.createdBy) === userId ||
    userIdOf(task.assignedTo) === userId ||
    hasEditShare;
};

const canManageTask = async (task, user) => {
  if (user.role === "admin") return true;
  if (task.teamId) {
    const role = await getTeamRole(task, user);
    return Boolean(role && (
      userIdOf(task.createdBy) === String(user.id) ||
      ["owner", "admin"].includes(role)
    ));
  }
  return userIdOf(task.createdBy) === String(user.id);
};

module.exports = {
  getTaskAccessFilter,
  canViewTask,
  canEditTask,
  canManageTask,
  getTeamRole,
};
