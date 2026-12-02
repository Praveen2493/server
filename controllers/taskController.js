const Comment = require("../models/commentModel");
const Notification = require("../models/Notification");
const Task = require("../models/Task");
const Team = require("../models/Team");
const User = require("../models/User");
const {
  canEditTask,
  canManageTask,
  canViewTask,
  getTaskAccessFilter,
} = require("../utils/taskAccess");
const notifyTaskUsers = require("../utils/taskNotifications");

const populateTaskUsers = (query) => query
  .populate("assignedTo", "name email")
  .populate("createdBy", "name email")
  .populate("teamId", "name description")
  .populate("sharedWith.userId", "name email");

const taskFields = ["title", "description", "category", "priority", "status", "deadline"];

exports.createTask = async (req, res) => {
  try {
    const taskData = {};
    taskFields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        taskData[field] = field === "deadline" && !req.body[field]
          ? null
          : req.body[field];
      }
    });
    taskData.imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.imageUrl || "";
    taskData.createdBy = req.user.id;
    if (req.body.teamId) {
      const team = await Team.findOne({
        _id: req.body.teamId,
        ...(req.user.role === "admin" ? {} : { "members.userId": req.user.id }),
      }).select("_id");
      if (!team) {
        return res.status(403).json({ success: false, message: "You must be a team member to create a team task" });
      }
      taskData.teamId = team._id;
    }

    const task = await Task.create(taskData);
    res.status(201).json({ success: true, task });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getTask = async (req, res) => {
  try {
    const {
      search,
      category,
      status,
      priority,
      sort,
    } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    const filters = {};
    if (search) {
      const escapedSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.title = { $regex: escapedSearch, $options: "i" };
    }
    if (category && category !== "All") filters.category = category;
    if (status && status !== "All") filters.status = status;
    if (priority && priority !== "All") filters.priority = priority;

    const filter = { $and: [await getTaskAccessFilter(req.user), filters] };
    const totalTasks = await Task.countDocuments(filter);
    let tasks;

    if (sort === "priority") {
      const results = await Task.aggregate([
        { $match: filter },
        {
          $addFields: {
            priorityRank: {
              $switch: {
                branches: [
                  { case: { $eq: ["$priority", "High"] }, then: 3 },
                  { case: { $eq: ["$priority", "Medium"] }, then: 2 },
                  { case: { $eq: ["$priority", "Low"] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { priorityRank: -1, createdAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]);
      tasks = await Task.populate(results, [
        { path: "assignedTo", select: "name email" },
        { path: "createdBy", select: "name email" },
        { path: "teamId", select: "name description" },
        { path: "sharedWith.userId", select: "name email" },
      ]);
    } else {
      const sortOption = sort === "oldest"
        ? { createdAt: 1 }
        : sort === "deadline"
          ? { deadline: 1, createdAt: -1 }
          : { createdAt: -1 };
      tasks = await populateTaskUsers(
        Task.find(filter)
          .sort(sortOption)
          .skip((page - 1) * limit)
          .limit(limit)
      );
    }

    tasks = await Promise.all(tasks.map(async (task) => {
      const taskData = typeof task.toObject === "function" ? task.toObject() : task;
      return {
        ...taskData,
        canEdit: await canEditTask(task, req.user),
        canDelete: await canManageTask(task, req.user),
      };
    }));

    res.status(200).json({
      success: true,
      count: tasks.length,
      totalTasks,
      totalPages: Math.ceil(totalTasks / limit),
      currentPage: page,
      tasks,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTaskById = async (req, res) => {
  try {
    const task = await populateTaskUsers(Task.findById(req.params.id));
    if (!task || !await canViewTask(task, req.user)) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    res.status(200).json({
      success: true,
      task,
      permission: await canEditTask(task, req.user) ? "edit" : "view",
      canManageSharing: await canManageTask(task, req.user),
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateTask = async (req, res) => {
  try {
    const existingTask = await Task.findById(req.params.id);
    if (!existingTask) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    if (!await canEditTask(existingTask, req.user)) {
      return res.status(403).json({ success: false, message: "You are not allowed to update this task" });
    }

    const updateData = {};
    taskFields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = field === "deadline" && !req.body[field]
          ? null
          : req.body[field];
      }
    });
    if (req.file) updateData.imageUrl = `/uploads/${req.file.filename}`;
    if (Object.prototype.hasOwnProperty.call(updateData, "deadline")) {
      updateData.reminderSentAt = null;
    }
    if (Object.prototype.hasOwnProperty.call(updateData, "status") && updateData.status !== existingTask.status) {
      updateData.reminderSentAt = null;
    }

    const task = await Task.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    const statusChanged = existingTask.status !== task.status;
    const message = statusChanged
      ? `Task "${task.title}" status changed from ${existingTask.status} to ${task.status}.`
      : `Task "${task.title}" was updated.`;
    await notifyTaskUsers(
      task,
      message,
      statusChanged ? `Task status changed: ${task.title}` : `Task updated: ${task.title}`,
      { excludeUserId: req.user.id }
    );

    res.status(200).json({ success: true, task });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({ success: false, message: "Only the task creator or a team admin can delete this task" });
    }

    await Promise.all([
      task.deleteOne(),
      Comment.deleteMany({ taskId: task._id }),
    ]);
    res.status(200).json({ success: true, message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignTask = async (req, res) => {
  try {
    const { userId } = req.body;
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({ success: false, message: "Only the task creator or a team admin can assign this task" });
    }

    if (userId) {
      const assignedUser = await User.findById(userId).select("name email");
      if (!assignedUser) {
        return res.status(404).json({ success: false, message: "User to assign not found" });
      }
      if (task.teamId) {
        const isMember = await Team.exists({
          _id: task.teamId,
          "members.userId": assignedUser._id,
        });
        if (!isMember) {
          return res.status(400).json({ success: false, message: "Only members of this team can be assigned to its tasks" });
        }
      }
      task.assignedTo = assignedUser._id;
    } else {
      task.assignedTo = null;
    }

    task.reminderSentAt = null;
    await task.save();
    if (task.assignedTo) {
      await notifyTaskUsers(
        task,
        `You have been assigned task: ${task.title}`,
        `Task assigned: ${task.title}`,
        { userIds: [task.assignedTo], excludeUserId: req.user.id }
      );
    }

    res.json({ success: true, message: "Task assigned", task });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.shareTask = async (req, res) => {
  try {
    const { userId, permission } = req.body;
    if (!["view", "edit"].includes(permission)) {
      return res.status(400).json({ success: false, message: "Permission must be view or edit" });
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({ success: false, message: "Only the task creator or a team admin can manage sharing" });
    }

    const sharedUser = await User.findById(userId).select("name email");
    if (!sharedUser) {
      return res.status(404).json({ success: false, message: "User to share with not found" });
    }
    if (String(sharedUser._id) === String(task.createdBy)) {
      return res.status(400).json({ success: false, message: "The task creator already has access" });
    }

    const existingShare = task.sharedWith.find((share) => String(share.userId) === String(sharedUser._id));
    if (existingShare) {
      existingShare.permission = permission;
    } else {
      task.sharedWith.push({ userId: sharedUser._id, permission });
    }
    await task.save();

    await notifyTaskUsers(
      task,
      `Task "${task.title}" was shared with you with ${permission} access.`,
      `Task shared: ${task.title}`,
      { userIds: [sharedUser._id], excludeUserId: req.user.id }
    );

    const populatedTask = await populateTaskUsers(Task.findById(task._id));
    res.status(200).json({ success: true, task: populatedTask });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.removeTaskShare = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({ success: false, message: "Only the task creator or a team admin can manage sharing" });
    }

    const wasShared = task.sharedWith.some(
      (share) => String(share.userId) === String(req.params.userId)
    );
    task.sharedWith = task.sharedWith.filter(
      (share) => String(share.userId) !== String(req.params.userId)
    );
    await task.save();
    if (wasShared) {
      await notifyTaskUsers(
        task,
        `Your access to task "${task.title}" was removed.`,
        `Task access removed: ${task.title}`,
        { userIds: [req.params.userId], excludeUserId: req.user.id }
      );
    }
    res.status(200).json({ success: true, task });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );
    res.status(200).json({ success: true, message: "Notifications marked as read" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
