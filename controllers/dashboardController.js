const Task = require("../models/Task");
const { getTaskAccessFilter } = require("../utils/taskAccess");

exports.getDashboardStats = async (req, res) => {
  try {
    const taskFilter = await getTaskAccessFilter(req.user);

    const totalTasks = await Task.countDocuments(taskFilter);

    const completedTasks = await Task.countDocuments({ ...taskFilter, status: "Completed" });

    const pendingTasks = await Task.countDocuments({ ...taskFilter, status: "Pending" });

    const inProgressTasks = await Task.countDocuments({ ...taskFilter, status: "In Progress" });

    const highPriorityTasks = await Task.countDocuments({ ...taskFilter, priority: "High" });

    res.status(200).json({
      success: true,

      stats: {
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        highPriorityTasks,
      },
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }
};