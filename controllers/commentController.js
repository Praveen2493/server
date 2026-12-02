const Comment = require("../models/commentModel");
const Task = require("../models/Task");
const { canEditTask, canViewTask } = require("../utils/taskAccess");
const notifyTaskUsers = require("../utils/taskNotifications");

exports.addComment =
  async (req,res)=>{

    try {
      const task = await Task.findById(req.params.taskId);
      if (!task || !await canViewTask(task, req.user)) {
        return res.status(404).json({
          success: false,
          message: "Task not found",
        });
      }
      if (!await canEditTask(task, req.user)) {
        return res.status(403).json({
          success: false,
          message: "You need edit access to comment on this task",
        });
      }

      const text = typeof req.body.comment === "string"
        ? req.body.comment.trim()
        : "";
      if (!text) {
        return res.status(400).json({
          success: false,
          message: "Comment cannot be empty",
        });
      }

      let parentComment = null;
      if (req.body.parentComment) {
        parentComment = await Comment.findOne({
          _id: req.body.parentComment,
          taskId: task._id,
        });
        if (!parentComment) {
          return res.status(404).json({
            success: false,
            message: "Parent comment not found",
          });
        }
      }

      const comment =
        await Comment.create({

          taskId:
            req.params.taskId,

          userId:
            req.user.id,

          comment:
            text,

          parentComment: parentComment?._id || null,

        });

      await notifyTaskUsers(
        task,
        `${req.user.name || req.user.email || "A collaborator"} commented on task "${task.title}".`,
        `New comment on ${task.title}`,
        { excludeUserId: req.user.id }
      );

      res.status(201).json({
        success:true,
        comment
      });

    } catch(error){

      res.status(500).json({
        success:false,
        message:error.message
      });

    }

};



exports.getComments =
async (req, res) => {

  try {
    const task = await Task.findById(req.params.taskId);
    if (!task || !await canViewTask(task, req.user)) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const comments =
      await Comment.find({
        taskId:
          req.params.taskId,
      })
      .populate(
        "userId",
        "name"
      )
      .populate(
        "parentComment",
        "comment userId createdAt"
      )
      .sort({
        createdAt: 1,
      });

    res.json({
      success: true,
      comments,
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }

};