import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import { User } from "../models/User.js";
import { Category } from "../models/Category.js";
import { Expense } from "../models/Expense.js";
import { Income } from "../models/Income.js";

const router = express.Router();

const defaultCategories = [
  { name: "Food & Dining", color: "#e74c3c" },
  { name: "Transport", color: "#3498db" },
  { name: "Utilities", color: "#9b59b6" },
  { name: "Shopping", color: "#f39c12" },
  { name: "Other", color: "#95a5a6" },
];

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email required"),
    body("password").isLength({ min: 6 }).withMessage("Min 6 characters"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "Email already registered" });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });
    for (const c of defaultCategories) {
      await Category.create({ user: user._id, name: c.name, color: c.color });
    }
    const categories = await Category.find({ user: user._id }).sort({ name: 1 });
    const pick = (name) => categories.find((c) => c.name === name);
    const food = pick("Food & Dining") || categories[0];
    const transport = pick("Transport") || categories[1] || categories[0];
    const shopping = pick("Shopping") || categories[0];
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 86400000);
    if (food) {
      await Expense.create({
        user: user._id,
        category: food._id,
        amount: 52.4,
        description: "Demo: groceries & coffee",
        date: dayAgo,
      });
    }
    if (transport) {
      await Expense.create({
        user: user._id,
        category: transport._id,
        amount: 18,
        description: "Demo: transit pass",
        date: now,
      });
    }
    if (shopping && shopping._id.toString() !== (food?._id || "").toString()) {
      await Expense.create({
        user: user._id,
        category: shopping._id,
        amount: 29.99,
        description: "Demo: office supplies",
        date: now,
      });
    }
    await Income.create({
      user: user._id,
      amount: 3500,
      source: "Salary",
      description: "Demo: monthly paycheck",
      date: now,
    });
    await Income.create({
      user: user._id,
      amount: 220,
      source: "Freelance",
      description: "Demo: small contract",
      date: dayAgo,
    });
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  }
);

router.post(
  "/login",
  [
    body("email").isEmail(),
    body("password").notEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  }
);

export default router;
