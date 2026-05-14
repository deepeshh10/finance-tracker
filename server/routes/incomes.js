import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { body, query, validationResult } from "express-validator";
import { Income } from "../models/Income.js";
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
    query("source").optional().isString().trim(),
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
    if (req.query.source) {
      filter.source = new RegExp(`^${escapeRegex(req.query.source)}$`, "i");
    }
    const incomes = await Income.find(filter).sort({ date: -1 }).lean();
    res.json(incomes);
  }
);

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.post(
  "/",
  upload.single("receipt"),
  [
    body("amount").isFloat({ min: 0 }),
    body("source").trim().notEmpty(),
    body("description").optional().isString(),
    body("date").optional().isISO8601(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ errors: errors.array() });
    }
    const income = await Income.create({
      user: req.user._id,
      amount: Number(req.body.amount),
      source: req.body.source.trim(),
      description: req.body.description || "",
      date: req.body.date ? new Date(req.body.date) : new Date(),
      receiptPath: req.file ? `/uploads/${req.file.filename}` : null,
    });
    res.status(201).json(income);
  }
);

router.put(
  "/:id",
  upload.single("receipt"),
  [
    body("amount").optional().isFloat({ min: 0 }),
    body("source").optional().trim().notEmpty(),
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
    const income = await Income.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!income) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "Income not found" });
    }
    if (req.body.amount != null) income.amount = Number(req.body.amount);
    if (req.body.source != null) income.source = req.body.source.trim();
    if (req.body.description != null) income.description = req.body.description;
    if (req.body.date) income.date = new Date(req.body.date);
    if (req.file) {
      if (income.receiptPath) {
        const oldPath = path.join(__dirname, "..", income.receiptPath.replace(/^\//, ""));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      income.receiptPath = `/uploads/${req.file.filename}`;
    } else if (req.body.clearReceipt === true || req.body.clearReceipt === "true") {
      if (income.receiptPath) {
        const oldPath = path.join(__dirname, "..", income.receiptPath.replace(/^\//, ""));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      income.receiptPath = null;
    }
    await income.save();
    res.json(income.toObject());
  }
);

router.delete("/:id", async (req, res) => {
  const income = await Income.findOne({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!income) {
    return res.status(404).json({ message: "Income not found" });
  }
  if (income.receiptPath) {
    const oldPath = path.join(__dirname, "..", income.receiptPath.replace(/^\//, ""));
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  await income.deleteOne();
  res.json({ message: "Deleted" });
});

export default router;
