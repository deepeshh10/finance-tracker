import express from "express";
import { query, validationResult } from "express-validator";
import mongoose from "mongoose";
import { Expense } from "../models/Expense.js";
import { Income } from "../models/Income.js";
import { authRequired } from "../middleware/auth.js";

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const router = express.Router();
router.use(authRequired);

router.get(
  "/summary",
  [
    query("start").optional().isISO8601(),
    query("end").optional().isISO8601(),
    query("category").optional().isMongoId(),
    query("incomeSource").optional().isString().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const userId = new mongoose.Types.ObjectId(req.user._id);
    const dateClause = {};
    if (req.query.start || req.query.end) {
      dateClause.date = {};
      if (req.query.start) dateClause.date.$gte = new Date(req.query.start);
      if (req.query.end) dateClause.date.$lte = new Date(req.query.end);
    }

    const matchIncome = { user: userId, ...dateClause };
    if (req.query.incomeSource) {
      matchIncome.source = new RegExp(`^${escapeRegex(req.query.incomeSource)}$`, "i");
    }
    const matchExpense = { user: userId, ...dateClause };
    if (req.query.category) {
      matchExpense.category = new mongoose.Types.ObjectId(req.query.category);
    }

    const byCategory = await Expense.aggregate([
      { $match: matchExpense },
      {
        $group: {
          _id: "$category",
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "cat",
        },
      },
      { $unwind: "$cat" },
      {
        $project: {
          _id: 0,
          categoryId: "$_id",
          name: "$cat.name",
          color: "$cat.color",
          total: 1,
          count: 1,
        },
      },
      { $sort: { total: -1 } },
    ]);

    const totalExpensesAgg = await Expense.aggregate([
      { $match: matchExpense },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const totalExpenses = totalExpensesAgg[0]?.total ?? 0;

    const totalIncomeAgg = await Income.aggregate([
      { $match: matchIncome },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const totalIncome = totalIncomeAgg[0]?.total ?? 0;

    const byIncomeSource = await Income.aggregate([
      { $match: matchIncome },
      {
        $group: {
          _id: { $toLower: "$source" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
          label: { $first: "$source" },
        },
      },
      {
        $project: {
          _id: 0,
          name: "$label",
          total: 1,
          count: 1,
        },
      },
      { $sort: { total: -1 } },
    ]);

    const recentExpenses = await Expense.find(matchExpense)
      .sort({ date: -1, createdAt: -1 })
      .limit(5)
      .populate("category", "name color")
      .lean();

    const recentIncome = await Income.find(matchIncome)
      .sort({ date: -1, createdAt: -1 })
      .limit(5)
      .lean();

    res.json({
      totalExpenses,
      totalIncome,
      net: totalIncome - totalExpenses,
      byCategory,
      byIncomeSource,
      recentExpenses,
      recentIncome,
    });
  }
);

export default router;
