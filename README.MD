# Task Management System - Backend API

## Project Overview

This is the backend API for the **Task Management System** developed using **Node.js**, **Express.js**, and **MongoDB**. It provides secure authentication using JWT and REST APIs for managing users, tasks, comments, dashboards, and profile management.

---

## Features

* User Registration
* User Login with JWT Authentication
* Protected API Routes
* User Profile Management
* Upload Profile Image
* Change Password
* Team creation and membership management with owner, admin, and member roles
* Task Management (Create, Read, Update, Delete)
* Team-scoped task access and assignment to team members
* Task assignments with deadline reminders
* Task sharing with view and edit permissions
* Threaded comments with task-level access control
* Email and in-app notifications for assignments, updates, status changes, and approaching deadlines
* Priority sorting and overdue task highlighting
* User-scoped dashboard statistics
* MongoDB Atlas Database
* REST API Architecture

---

## Technology Stack

* Node.js
* Express.js
* MongoDB Atlas
* Mongoose
* JWT (JSON Web Token)
* bcryptjs
* Multer
* CORS
* Dotenv

---

## Project Structure

```
server
│
├── config
│   └── db.js
│
├── controllers
│
├── middleware
│
├── models
│
├── routes
│
├── uploads
│
├── server.js
│
├── package.json
│
└── .env
```

---

## Installation

Clone the repository

```
git clone <your-backend-github-repository>
```

Move into the project

```
cd server
```

Install dependencies

```
npm install
```

Start development server

```
npm run dev
```

Run production server

```
npm start
```

---

## Environment Variables

Create a `.env` file in the project root.

Example:

```
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_secret_key

EMAIL_USER=your_email_address

EMAIL_PASS=your_email_app_password

CLIENT_URL=https://your-frontend-url.netlify.app

DEADLINE_REMINDER_HOURS=24
```

Configure `EMAIL_USER` and `EMAIL_PASS` with credentials for a Nodemailer-supported Gmail account (use an app password). The reminder worker checks every 15 minutes and notifies the assigned user once per deadline, within the configured number of hours. Changing a deadline or assignee resets its reminder.

---

## API Base URL

Development

```
http://localhost:5000/api
```

Production

```
https://your-render-app.onrender.com/api
```

---

## API Endpoints

### Authentication

| Method | Endpoint           |
| ------ | ------------------ |
| POST   | /api/auth/register |
| POST   | /api/auth/login    |

### Users

| Method | Endpoint                   |
| ------ | -------------------------- |
| GET    | /api/users                 |
| GET    | /api/users/profile         |
| PUT    | /api/users/profile         |
| PUT    | /api/users/change-password |
| POST   | /api/users/profile-image   |

### Teams

| Method | Endpoint                          | Permission |
| ------ | --------------------------------- | ---------- |
| GET    | /api/teams                        | Authenticated user |
| POST   | /api/teams                        | Authenticated user |
| GET    | /api/teams/:id                    | Team member or global admin |
| PATCH  | /api/teams/:id                    | Team owner/admin or global admin |
| POST   | /api/teams/:id/members            | Team owner/admin or global admin |
| PATCH  | /api/teams/:id/members/:userId    | Team owner/admin or global admin |
| DELETE | /api/teams/:id/members/:userId    | Team owner/admin or global admin |

Team members are existing registered users added by email. A team has one owner; team admins manage membership and team details. All team members can view team tasks, while members can edit tasks they create or are assigned to. Team owners and admins can manage all team tasks.

### Tasks

| Method | Endpoint       |
| ------ | -------------- |
| GET    | /api/tasks     |
| POST   | /api/tasks     | Creates a personal task, or a team task when `teamId` is supplied |
| PUT    | /api/tasks/:id |
| DELETE | /api/tasks/:id |
| PUT    | /api/tasks/assign/:id |
| PUT    | /api/tasks/:id/shares |
| DELETE | /api/tasks/:id/shares/:userId |
| GET    | /api/tasks/notifications |
| PATCH  | /api/tasks/notifications/read |

### Dashboard

| Method | Endpoint       |
| ------ | -------------- |
| GET    | /api/dashboard |

### Comments

| Method | Endpoint              |
| ------ | --------------------- |
| GET    | /api/comments/:taskId |
| POST   | /api/comments/:taskId |

### Collaborators

| Method | Endpoint       |
| ------ | -------------- |
| GET    | /api/users     |

Task and comment reads are limited to tasks the authenticated user owns, is assigned to, or has been explicitly granted access to. View-only collaborators can read comments but need edit access to post or reply.

---

## Deployment

### Frontend

Netlify

### Backend

Render

### Database

MongoDB Atlas

---

## Frontend Repository

Add your frontend GitHub repository link here.

---

## Frontend Live URL

Add your Netlify URL here.

---

## Backend Live URL

Add your Render URL here.

---

## Author

Praveen Kumar

---

## License

This project is created for learning and educational purposes as part of the GUVI Full Stack Development Program.
