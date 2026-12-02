const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const taskRouters = require("./routes/taskRoutes");
const testRoutes = require("./routes/testRoutes");
const commentRoutes = require("./routes/commentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const userRoutes = require("./routes/userRoutes");
const teamRoutes = require("./routes/teamRoutes");
const { startDeadlineReminders } = require("./utils/deadlineReminders");


// Connect Database
connectDB()
    .then(startDeadlineReminders)
    .catch((error) => {
        console.error("Unable to start database-dependent services:", error.message);
        process.exit(1);
    });

const app = express();   

const allowedOrigins = [
    process.env.CLIENT_URL,
    "http://localhost:3000",
    "http://localhost:5173",
].filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRouters);
app.use("/api/test", testRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/users", userRoutes);
app.use("/api/teams", teamRoutes);
app.use("/uploads", express.static(
    path.join(__dirname, "uploads")
  )
);
app.use("/api/uploads", express.static(
        path.join(__dirname, "uploads")
    )
);

app.use((error, req, res, next) => {
    if (error instanceof require("multer").MulterError) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }

    if (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }

    next();
});


app.get("/", (req, res) => {
    res.send("Task Management API running");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});