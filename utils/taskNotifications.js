const Notification = require("../models/Notification");
const User = require("../models/User");
const sendEmail = require("./sendEmail");

const notifyTaskUsers = async (
  task,
  message,
  subject,
  { userIds, excludeUserId } = {}
) => {
  const recipients = userIds || [
    task.createdBy,
    task.assignedTo,
    ...(task.sharedWith || []).map((share) => share.userId),
  ];

  const recipientIds = [...new Set(
    recipients
      .filter(Boolean)
      .map(String)
      .filter((id) => id !== String(excludeUserId || ""))
  )];

  await Promise.all(recipientIds.map(async (userId) => {
    try {
      await Notification.create({ userId, message });
    } catch (error) {
      console.error(`Unable to save task notification for ${userId}:`, error.message);
    }
  }));

  setImmediate(async () => {
    let users;
    try {
      users = await User.find({ _id: { $in: recipientIds } }).select("email");
    } catch (error) {
      console.error("Unable to load task notification email recipients:", error.message);
      return;
    }

    await Promise.all(users.map(async (user) => {
      if (!user.email) return;
      try {
        await sendEmail(user.email, subject, message);
      } catch (error) {
        console.error(`Unable to send task notification email for user ${user._id}:`, error.message);
      }
    }));
  });
};

module.exports = notifyTaskUsers;
