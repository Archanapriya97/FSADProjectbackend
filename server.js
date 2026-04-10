import express from "express";
import multer from "multer";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { existsSync } from "fs";

const app = express();
const upload = multer();
const PORT = process.env.PORT || 8080;
const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = join(__dirname, "dist");

const DEFAULT_USERS = [
  {
    id: 1,
    fullName: "Platform Admin",
    email: "admin@campus.edu",
    password: "Admin@1234",
    role: "ADMIN",
  },
  {
    id: 2,
    fullName: "Demo Student",
    email: "student@campus.edu",
    password: "Student@1234",
    role: "STUDENT",
  },
];

const DEFAULT_ASSIGNMENTS = [
  {
    id: 101,
    title: "AI Ethics Reflection",
    due_date: new Date(Date.now() + 3 * 86400000).toISOString(),
    submission_count: 2,
    review_assignment_count: 2,
  },
  {
    id: 102,
    title: "Distributed Systems Mini Project",
    due_date: new Date(Date.now() + 7 * 86400000).toISOString(),
    submission_count: 3,
    review_assignment_count: 3,
  },
];

const DEFAULT_SUBMISSIONS = [
  {
    id: 201,
    student_name: "Demo Student",
    assignment_title: "AI Ethics Reflection",
    version_number: 2,
    review_count: 1,
  },
  {
    id: 202,
    student_name: "Priya Shah",
    assignment_title: "Distributed Systems Mini Project",
    version_number: 1,
    review_count: 0,
  },
];

const DEFAULT_PROJECTS = [
  { id: 301, name: "Data Viz Squad", description: "Building a visual analytics prototype" },
  { id: 302, name: "Cloud Dev Team", description: "Deploying multi-service classroom app" },
];

const DEFAULT_REVIEWS = [
  { id: 401, assignment_title: "AI Ethics Reflection", reviewee_name: "Rahul Verma", status: "PENDING" },
  { id: 402, assignment_title: "Distributed Systems Mini Project", reviewee_name: "Aarav Mehta", status: "PENDING" },
];

const DEFAULT_FEEDBACK = [
  {
    review_id: 501,
    assignment_title: "AI Ethics Reflection",
    overall_rating: "4.33",
    comments: "Excellent structure and solid references.",
  },
];

const DEFAULT_NOTIFICATIONS = [
  { id: 601, title: "New peer review assigned", message: "You have 2 pending peer reviews." },
  { id: 602, title: "Feedback received", message: "Your latest submission has new feedback." },
];

let users = [...DEFAULT_USERS];
let assignments = [...DEFAULT_ASSIGNMENTS];
let submissions = [...DEFAULT_SUBMISSIONS];
let studentProjects = [...DEFAULT_PROJECTS];
let studentReviews = [...DEFAULT_REVIEWS];
let studentFeedback = [...DEFAULT_FEEDBACK];
let studentNotifications = [...DEFAULT_NOTIFICATIONS];
let authTokens = [];

function createToken(userId) {
  const token = `demo_${userId}_${Date.now()}`;
  authTokens.push({ token, userId, issuedAt: Date.now() });
  return token;
}

function getUserFromToken(headerValue) {
  if (!headerValue) return null;
  const parts = headerValue.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  const token = parts[1];
  const session = authTokens.find((entry) => entry.token === token);
  if (!session) return null;
  return users.find((user) => user.id === session.userId) || null;
}

function requireAuth(req, res, next) {
  const user = getUserFromToken(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  req.user = user;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };
}

function createResponse(data) {
  return { data };
}

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (existsSync(distPath)) {
  app.use(express.static(distPath));
}

app.post("/api/v1/auth/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find((item) => item.email.toLowerCase() === String(email).toLowerCase());
  if (!user || user.password !== password) {
    return res.status(400).json({ message: "Invalid credentials" });
  }
  const token = createToken(user.id);
  res.json(createResponse({ token, user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } }));
});

app.post("/api/v1/auth/register", (req, res) => {
  const { fullName, email, password, role } = req.body;
  const normalizedEmail = String(email || "").toLowerCase();
  if (!fullName || !normalizedEmail || !password) {
    return res.status(400).json({ message: "Missing registration fields" });
  }
  if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
    return res.status(400).json({ message: "Email is already registered" });
  }
  const nextId = Math.max(...users.map((item) => item.id), 0) + 1;
  const newUser = {
    id: nextId,
    fullName,
    email: normalizedEmail,
    password,
    role: role || "STUDENT",
  };
  users.push(newUser);
  const token = createToken(newUser.id);
  res.json(createResponse({ token, user: { id: newUser.id, fullName: newUser.fullName, email: newUser.email, role: newUser.role } }));
});

app.get("/api/v1/auth/me", requireAuth, (req, res) => {
  res.json(createResponse({ user: { id: req.user.id, fullName: req.user.fullName, email: req.user.email, role: req.user.role } }));
});

app.get("/api/v1/admin/dashboard", requireAuth, requireRole("ADMIN"), (req, res) => {
  const reviewCount = assignments.reduce((total, row) => total + Number(row.review_assignment_count || 0), 0);
  res.json(
    createResponse({
      totalAssignments: assignments.length,
      totalReviews: reviewCount,
      pendingReviews: Math.max(reviewCount - 1, 0),
      averageReviewRating: "4.37",
    })
  );
});

app.get("/api/v1/admin/assignments", requireAuth, requireRole("ADMIN"), (req, res) => {
  res.json(createResponse(assignments));
});

app.get("/api/v1/admin/submissions", requireAuth, requireRole("ADMIN"), (req, res) => {
  res.json(createResponse(submissions));
});

app.post("/api/v1/admin/assignments", requireAuth, requireRole("ADMIN"), (req, res) => {
  const { title, description, dueDate, projectId } = req.body;
  if (!title || !dueDate) {
    return res.status(400).json({ message: "Assignment title and due date are required" });
  }
  const nextId = Math.max(...assignments.map((item) => item.id), 0) + 1;
  const assignment = {
    id: nextId,
    title,
    description: description || "",
    due_date: dueDate,
    submission_count: 0,
    review_assignment_count: 0,
    projectId: projectId ? Number(projectId) : null,
  };
  assignments.unshift(assignment);
  res.json(createResponse(assignment));
});

app.post("/api/v1/admin/peer-reviews/assign", requireAuth, requireRole("ADMIN"), (req, res) => {
  const { assignmentId } = req.body;
  const assignment = assignments.find((item) => item.id === Number(assignmentId));
  if (!assignment) {
    return res.status(404).json({ message: "Assignment not found" });
  }
  assignment.review_assignment_count = Number(assignment.review_assignment_count || 0) + 1;
  res.json(createResponse({ success: true }));
});

app.get("/api/v1/student/projects", requireAuth, requireRole("STUDENT"), (req, res) => {
  res.json(createResponse(studentProjects));
});

app.get("/api/v1/student/reviews/assigned", requireAuth, requireRole("STUDENT"), (req, res) => {
  res.json(createResponse(studentReviews));
});

app.get("/api/v1/student/feedback/received", requireAuth, requireRole("STUDENT"), (req, res) => {
  res.json(createResponse(studentFeedback));
});

app.get("/api/v1/student/notifications", requireAuth, requireRole("STUDENT"), (req, res) => {
  res.json(createResponse(studentNotifications));
});

app.post("/api/v1/student/projects", requireAuth, requireRole("STUDENT"), (req, res) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ message: "Project name is required" });
  }
  const nextId = Math.max(...studentProjects.map((item) => item.id), 300) + 1;
  const project = { id: nextId, name, description: description || "" };
  studentProjects.unshift(project);
  res.json(createResponse(project));
});

app.post("/api/v1/student/projects/join", requireAuth, requireRole("STUDENT"), (req, res) => {
  const { projectId } = req.body;
  const project = studentProjects.find((item) => item.id === Number(projectId));
  if (!project) {
    return res.status(404).json({ message: "Project not found" });
  }
  studentNotifications.unshift({
    id: Date.now(),
    title: "Project joined",
    message: `Successfully joined project #${projectId}.`,
  });
  res.json(createResponse({ success: true }));
});

app.post("/api/v1/student/submissions", requireAuth, requireRole("STUDENT"), upload.single("submissionFile"), (req, res) => {
  const { assignmentId, contentText } = req.body;
  if (!assignmentId) {
    return res.status(400).json({ message: "Assignment ID is required" });
  }
  const nextId = Math.max(...submissions.map((item) => item.id), 200) + 1;
  submissions.unshift({
    id: nextId,
    student_name: req.user.fullName,
    assignment_title: `Assignment #${assignmentId}`,
    version_number: 1,
    review_count: 0,
    contentText: contentText || "",
    fileName: req.file?.originalname || null,
  });
  studentNotifications.unshift({
    id: Date.now(),
    title: "Submission uploaded",
    message: `Submission for assignment #${assignmentId} saved successfully.`,
  });
  res.json(createResponse({ success: true }));
});

app.post("/api/v1/student/reviews", requireAuth, requireRole("STUDENT"), (req, res) => {
  const { peerReviewAssignmentId } = req.body;
  if (!peerReviewAssignmentId) {
    return res.status(400).json({ message: "Peer review assignment ID is required" });
  }
  studentReviews = studentReviews.map((item) => {
    if (item.id === Number(peerReviewAssignmentId)) {
      return { ...item, status: "COMPLETED" };
    }
    return item;
  });
  res.json(createResponse({ success: true }));
});

app.get(/^(?!\/api\/).*/, (req, res) => {
  const indexPath = join(distPath, "index.html");
  if (existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  res.send("Peer Review backend is running.");
});

app.listen(PORT, () => {
  console.log(`Backend server listening on http://localhost:${PORT}`);
});
