import mongoose from "mongoose";

const incomeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 0 },
    source: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    date: { type: Date, required: true, default: Date.now },
    receiptPath: { type: String, default: null },
  },
  { timestamps: true }
);

incomeSchema.index({ user: 1, date: -1 });

export const Income = mongoose.model("Income", incomeSchema);
