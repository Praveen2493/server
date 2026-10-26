const Task = require("../models/Task");
const notifyTaskUsers = require("./taskNotifications");

const runDeadlineReminderCheck = async () => {
  const now = new Date();
  const reminderHours = Math.max(1, Number.parseInt(process.env.DEADLINE_REMINDER_HOURS, 10) || 24);
  const reminderCutoff = new Date(now.getTime() + reminderHours * 60 * 60 * 1000);
  const tasks = await Task.find({
    assignedTo: { $ne: null },
    status: { $ne: "Completed" },
    deadline: { $gte: now, $lte: reminderCutoff },
    reminderSentAt: null,
  });

  for (const task of tasks) {
    const claimedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        deadline: task.deadline,
        assignedTo: task.assignedTo,
        status: { $ne: "Completed" },
        reminderSentAt: null,
      },
      { $set: { reminderSentAt: new Date() } },
      { new: true }
    );
    if (!claimedTask) continue;

    await notifyTaskUsers(
      claimedTask,
      `Reminder: "${claimedTask.title}" is due ${claimedTask.deadline.toLocaleString()}.`,
      `Task deadline approaching: ${claimedTask.title}`,
      { userIds: [claimedTask.assignedTo] }
    );
  }
};

const startDeadlineReminders = () => {
  const intervalMs = 15 * 60 * 1000;
  const runAndLogErrors = () => {
    runDeadlineReminderCheck().catch((error) => {
      console.error("Deadline reminder check failed:", error.message);
    });
  };

  runAndLogErrors();
  const timer = setInterval(runAndLogErrors, intervalMs);
  timer.unref();
};

module.exports = { startDeadlineReminders, runDeadlineReminderCheck };
