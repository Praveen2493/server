const express = require("express");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware");

const {
  createTask,
  getTask,
  getTaskById,
  updateTask,
  deleteTask,
  assignTask,
  shareTask,
  removeTaskShare,
  getNotifications,
  markNotificationsRead,
} = require("../controllers/taskController");



router.post("/", authMiddleware, upload.single("file"), createTask);

router.get("/", authMiddleware, getTask);

router.get("/notifications", authMiddleware, getNotifications);

router.patch("/notifications/read", authMiddleware, markNotificationsRead);

router.put("/:id/shares", authMiddleware, shareTask);

router.delete("/:id/shares/:userId", authMiddleware, removeTaskShare);

router.put("/assign/:id", authMiddleware, assignTask);

router.get("/:id", authMiddleware, getTaskById);

router.put("/:id", authMiddleware, upload.single("file"), updateTask);

router.delete("/:id", authMiddleware, deleteTask);

router.post(
  "/upload",
  authMiddleware,
  upload.single("file"),
  (req, res) => {
    res.status(200).json({
      success: true,
      file: req.file,
    });
  }
);

module.exports = router;