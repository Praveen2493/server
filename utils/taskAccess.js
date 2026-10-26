const mongoose = require("mongoose");

const getTaskAccessFilter = (user) => {
  if (user.role === "admin") return {};

  const userId = new mongoose.Types.ObjectId(user.id);
  return {
    $or: [
      { createdBy: userId },
      { assignedTo: userId },
      { "sharedWith.userId": userId },
    ],
  };
};

const userIdOf = (value) => String(value?._id || value);

const canViewTask = (task, user) => {
  const userId = String(user.id);
  return user.role === "admin" ||
    userIdOf(task.createdBy) === userId ||
    userIdOf(task.assignedTo) === userId ||
    (task.sharedWith || []).some((share) => userIdOf(share.userId) === userId);
};

const canEditTask = (task, user) => {
  const userId = String(user.id);
  return user.role === "admin" ||
    userIdOf(task.createdBy) === userId ||
    userIdOf(task.assignedTo) === userId ||
    (task.sharedWith || []).some(
      (share) => userIdOf(share.userId) === userId && share.permission === "edit"
    );
};

module.exports = { getTaskAccessFilter, canViewTask, canEditTask };
