import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { body, query, validationResult } from "express-validator";
import { Expense } from "../models/Expense.js";
import { Category } from "../models/Category.js";
import { authRequired } from "../middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, safe);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.(jpg|jpeg|png|gif|webp|pdf)$/i.test(file.originalname);
    cb(null, ok);
  },
});

const router = express.Router();
router.use(authRequired);

router.get(
  "/",
  [
    query("start").optional().isISO8601(),
    query("end").optional().isISO8601(),
    query("category").optional().isMongoId(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const filter = { user: req.user._id };
    if (req.query.start || req.query.end) {
      filter.date = {};
      if (req.query.start) filter.date.$gte = new Date(req.query.start);
      if (req.query.end) filter.date.$lte = new Date(req.query.end);
    }
    if (req.query.category) {
      filter.category = req.query.category;
    }
    const expenses = await Expense.find(filter)
      .populate("category", "name color")
      .sort({ date: -1 })
      .lean();
    res.json(expenses);
  }
);

router.post(
  "/",
  upload.single("receipt"),
  [
    body("amount").isFloat({ min: 0 }),
    body("category").isMongoId(),
    body("description").optional().isString(),
    body("date").optional().isISO8601(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ errors: errors.array() });
    }
    const cat = await Category.findOne({
      _id: req.body.category,
      user: req.user._id,
    });
    if (!cat) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: "Invalid category" });
    }
    const expense = await Expense.create({
      user: req.user._id,
      category: req.body.category,
      amount: Number(req.body.amount),
      description: req.body.description || "",
      date: req.body.date ? new Date(req.body.date) : new Date(),
      receiptPath: req.file ? `/uploads/${req.file.filename}` : null,
    });
    const populated = await Expense.findById(expense._id)
      .populate("category", "name color")
      .lean();
    res.status(201).json(populated);
  }
);

router.put(
  "/:id",
  upload.single("receipt"),
  [
    body("amount").optional().isFloat({ min: 0 }),
    body("category").optional().isMongoId(),
    body("description").optional().isString(),
    body("date").optional().isISO8601(),
    body("clearReceipt").optional().isBoolean(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ errors: errors.array() });
    }
    const expense = await Expense.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!expense) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "Expense not found" });
    }
    if (req.body.category) {
      const cat = await Category.findOne({
        _id: req.body.category,
        user: req.user._id,
      });
      if (!cat) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "Invalid category" });
      }
      expense.category = req.body.category;
    }
    if (req.body.amount != null) expense.amount = Number(req.body.amount);
    if (req.body.description != null) expense.description = req.body.description;
    if (req.body.date) expense.date = new Date(req.body.date);
    if (req.file) {
      if (expense.receiptPath) {
        const oldPath = path.join(__dirname, "..", expense.receiptPath.replace(/^\//, ""));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      expense.receiptPath = `/uploads/${req.file.filename}`;
    } else if (req.body.clearReceipt === true || req.body.clearReceipt === "true") {
      if (expense.receiptPath) {
        const oldPath = path.join(__dirname, "..", expense.receiptPath.replace(/^\//, ""));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      expense.receiptPath = null;
    }
    await expense.save();
    const populated = await Expense.findById(expense._id)
      .populate("category", "name color")
      .lean();
    res.json(populated);
  }
);

router.delete("/:id", async (req, res) => {
  const expense = await Expense.findOne({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!expense) {
    return res.status(404).json({ message: "Expense not found" });
  }
  if (expense.receiptPath) {
    const oldPath = path.join(__dirname, "..", expense.receiptPath.replace(/^\//, ""));
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  await expense.deleteOne();
  res.json({ message: "Deleted" });
});

export default router;
