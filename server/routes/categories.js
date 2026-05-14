import express from "express";
import { body, validationResult } from "express-validator";
import { Category } from "../models/Category.js";
import { Expense } from "../models/Expense.js";
import { authRequired } from "../middleware/auth.js";

const router = express.Router();
router.use(authRequired);

router.get("/", async (req, res) => {
  const categories = await Category.find({ user: req.user._id }).sort({
    name: 1,
  });
  res.json(categories);
});

router.post(
  "/",
  [
    body("name").trim().notEmpty(),
    body("color").optional().isString(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    try {
      const cat = await Category.create({
        user: req.user._id,
        name: req.body.name,
        color: req.body.color || "#6c757d",
      });
      res.status(201).json(cat);
    } catch (e) {
      if (e.code === 11000) {
        return res.status(400).json({ message: "Category name already exists" });
      }
      throw e;
    }
  }
);

router.put(
  "/:id",
  [
    body("name").optional().trim().notEmpty(),
    body("color").optional().isString(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const cat = await Category.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!cat) {
      return res.status(404).json({ message: "Category not found" });
    }
    if (req.body.name != null) cat.name = req.body.name;
    if (req.body.color != null) cat.color = req.body.color;
    try {
      await cat.save();
      res.json(cat);
    } catch (e) {
      if (e.code === 11000) {
        return res.status(400).json({ message: "Category name already exists" });
      }
      throw e;
    }
  }
);

router.delete("/:id", async (req, res) => {
  const cat = await Category.findOne({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!cat) {
    return res.status(404).json({ message: "Category not found" });
  }
  const count = await Expense.countDocuments({
    user: req.user._id,
    category: cat._id,
  });
  if (count > 0) {
    return res.status(400).json({
      message: "Cannot delete category with existing expenses. Reassign or delete expenses first.",
    });
  }
  await cat.deleteOne();
  res.json({ message: "Deleted" });
});

export default router;
