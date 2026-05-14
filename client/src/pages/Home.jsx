import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DatePicker from "react-datepicker";
import moment from "moment";
import {
  uniqueNamesGenerator,
  adjectives,
  colors,
} from "unique-names-generator";
import {
  Navbar,
  Nav,
  Container,
  Button,
  Table,
  Modal,
  Form,
  Spinner,
  Badge,
  Dropdown,
  InputGroup,
  Alert,
  ToggleButton,
  ToggleButtonGroup,
} from "react-bootstrap";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import api from "../services/api.js";

const INCOME_SOURCES = [
  "Salary",
  "Freelance",
  "Investment",
  "Interest",
  "Gift",
  "Refund",
  "Other",
];

function assetUrl(path) {
  if (!path) return "";
  const base = import.meta.env.VITE_API_URL || "";
  return `${base}${path}`;
}

function rangeForPreset(preset) {
  const now = moment();
  switch (preset) {
    case "day":
      return {
        start: now.clone().startOf("day").toDate(),
        end: now.clone().endOf("day").toDate(),
      };
    case "week":
      return {
        start: now.clone().startOf("week").toDate(),
        end: now.clone().endOf("week").toDate(),
      };
    case "month":
      return {
        start: now.clone().startOf("month").toDate(),
        end: now.clone().endOf("month").toDate(),
      };
    case "year":
      return {
        start: now.clone().startOf("year").toDate(),
        end: now.clone().endOf("year").toDate(),
      };
    default:
      return {
        start: now.clone().startOf("month").toDate(),
        end: now.clone().endOf("month").toDate(),
      };
  }
}

function formatMoney(n) {
  return Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function Home() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [period, setPeriod] = useState("month");
  const [{ start, end }, setRange] = useState(() => rangeForPreset("month"));
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");

  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [savingExpense, setSavingExpense] = useState(false);

  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [savingIncome, setSavingIncome] = useState(false);

  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ name: "", color: "#5b9cfa" });
  const [editingCat, setEditingCat] = useState(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const expenseQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (start) p.set("start", moment(start).startOf("day").toISOString());
    if (end) p.set("end", moment(end).endOf("day").toISOString());
    if (categoryFilter) p.set("category", categoryFilter);
    return p.toString();
  }, [start, end, categoryFilter]);

  const incomeQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (start) p.set("start", moment(start).startOf("day").toISOString());
    if (end) p.set("end", moment(end).endOf("day").toISOString());
    if (sourceFilter.trim()) p.set("source", sourceFilter.trim());
    return p.toString();
  }, [start, end, sourceFilter]);

  const summaryQuery = useMemo(() => {
    const p = new URLSearchParams(expenseQuery);
    if (sourceFilter.trim()) p.set("incomeSource", sourceFilter.trim());
    return p.toString();
  }, [expenseQuery, sourceFilter]);

  useEffect(() => {
    if (!successMsg) return;
    const t = setTimeout(() => setSuccessMsg(""), 4000);
    return () => clearTimeout(t);
  }, [successMsg]);

  const loadCategories = useCallback(async () => {
    const { data } = await api.get("/api/categories");
    setCategories(data);
  }, []);

  const refresh = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [expRes, incRes, sumRes] = await Promise.all([
        api.get(`/api/expenses?${expenseQuery}`),
        api.get(`/api/incomes?${incomeQuery}`),
        api.get(`/api/reports/summary?${summaryQuery}`),
      ]);
      setExpenses(expRes.data);
      setIncomes(incRes.data);
      setSummary(sumRes.data);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [expenseQuery, incomeQuery, summaryQuery]);

  useEffect(() => {
    loadCategories().catch(() => setError("Could not load categories"));
  }, [loadCategories]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const onPeriodChange = (val) => {
    if (val == null) return;
    setPeriod(val);
    if (val !== "custom") {
      setRange(rangeForPreset(val));
    }
  };

  const rangeLabel = useMemo(() => {
    if (moment(start).isSame(end, "day")) {
      return moment(start).format("MMMM D, YYYY");
    }
    return `${moment(start).format("MMM D")} – ${moment(end).format("MMM D, YYYY")}`;
  }, [start, end]);

  const openNewExpense = () => {
    if (!categories.length) {
      setError("Add a category first.");
      setShowCatModal(true);
      return;
    }
    setEditingExpense({
      amount: "",
      category: categories[0]?._id || "",
      description: "",
      date: new Date(),
      receipt: null,
      clearReceipt: false,
    });
    setShowExpenseModal(true);
  };

  const openEditExpense = (ex) => {
    setEditingExpense({
      _id: ex._id,
      amount: String(ex.amount),
      category: ex.category?._id || ex.category,
      description: ex.description || "",
      date: ex.date ? new Date(ex.date) : new Date(),
      receipt: null,
      clearReceipt: false,
      existingReceipt: ex.receiptPath,
    });
    setShowExpenseModal(true);
  };

  const saveExpense = async (e) => {
    e.preventDefault();
    if (!editingExpense) return;
    setSavingExpense(true);
    setError("");
    const fd = new FormData();
    fd.append("amount", editingExpense.amount);
    fd.append("category", editingExpense.category);
    fd.append("description", editingExpense.description || "");
    fd.append("date", moment(editingExpense.date).toISOString());
    if (editingExpense.receipt) fd.append("receipt", editingExpense.receipt);
    if (editingExpense._id && editingExpense.clearReceipt) {
      fd.append("clearReceipt", "true");
    }
    try {
      if (editingExpense._id) {
        await api.put(`/api/expenses/${editingExpense._id}`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setSuccessMsg("Expense updated.");
      } else {
        await api.post("/api/expenses", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setSuccessMsg("Expense added.");
      }
      setShowExpenseModal(false);
      setEditingExpense(null);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save expense");
    } finally {
      setSavingExpense(false);
    }
  };

  const openNewIncome = () => {
    setEditingIncome({
      amount: "",
      source: "Salary",
      description: "",
      date: new Date(),
      receipt: null,
      clearReceipt: false,
    });
    setShowIncomeModal(true);
  };

  const openEditIncome = (row) => {
    setEditingIncome({
      _id: row._id,
      amount: String(row.amount),
      source: row.source || "Other",
      description: row.description || "",
      date: row.date ? new Date(row.date) : new Date(),
      receipt: null,
      clearReceipt: false,
      existingReceipt: row.receiptPath,
    });
    setShowIncomeModal(true);
  };

  const saveIncome = async (e) => {
    e.preventDefault();
    if (!editingIncome) return;
    setSavingIncome(true);
    setError("");
    const fd = new FormData();
    fd.append("amount", editingIncome.amount);
    fd.append("source", editingIncome.source.trim());
    fd.append("description", editingIncome.description || "");
    fd.append("date", moment(editingIncome.date).toISOString());
    if (editingIncome.receipt) fd.append("receipt", editingIncome.receipt);
    if (editingIncome._id && editingIncome.clearReceipt) {
      fd.append("clearReceipt", "true");
    }
    try {
      if (editingIncome._id) {
        await api.put(`/api/incomes/${editingIncome._id}`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setSuccessMsg("Income updated.");
      } else {
        await api.post("/api/incomes", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setSuccessMsg("Income recorded.");
      }
      setShowIncomeModal(false);
      setEditingIncome(null);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save income");
    } finally {
      setSavingIncome(false);
    }
  };

  const performDeleteExpense = async (id) => {
    setError("");
    try {
      await api.delete(`/api/expenses/${id}`);
      setSuccessMsg("Expense removed.");
      setDeleteConfirm(null);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed");
    }
  };

  const performDeleteIncome = async (id) => {
    setError("");
    try {
      await api.delete(`/api/incomes/${id}`);
      setSuccessMsg("Income removed.");
      setDeleteConfirm(null);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed");
    }
  };

  const performDeleteCategory = async (id) => {
    setError("");
    try {
      await api.delete(`/api/categories/${id}`);
      setSuccessMsg("Category deleted.");
      setDeleteConfirm(null);
      await loadCategories();
      if (categoryFilter === id) setCategoryFilter("");
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Cannot delete category");
    }
  };

  const suggestCategoryName = () => {
    const name = uniqueNamesGenerator({
      dictionaries: [adjectives, colors],
      separator: " ",
      style: "capital",
      length: 2,
    });
    setCatForm((f) => ({ ...f, name }));
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    setSavingCategory(true);
    setError("");
    try {
      if (editingCat) {
        await api.put(`/api/categories/${editingCat._id}`, catForm);
        setSuccessMsg("Category updated.");
      } else {
        await api.post("/api/categories", catForm);
        setSuccessMsg("Category created.");
      }
      setCatForm({ name: "", color: "#5b9cfa" });
      setEditingCat(null);
      await loadCategories();
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Category save failed");
    } finally {
      setSavingCategory(false);
    }
  };

  const net = summary?.net ?? 0;
  const totalExpenses = summary?.totalExpenses ?? 0;
  const totalIncome = summary?.totalIncome ?? 0;

  return (
    <>
      <Navbar expand="lg" className="app-navbar mb-3 mb-md-4">
        <Container className="app-shell d-flex flex-wrap align-items-center py-2 gap-2">
          <Navbar.Brand className="d-flex align-items-center gap-2 fw-bold mb-0">
            <span className="material-icons text-primary md-18">account_balance_wallet</span>
            <span>Money flow</span>
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="nav-coll" className="ms-auto" />
          <Navbar.Collapse id="nav-coll" className="justify-content-end">
            <Nav className="align-items-lg-center gap-2 mt-2 mt-lg-0 flex-wrap">
              <span className="nav-text small px-1">
                <span className="text-muted">Hi </span>
                <span className="fw-semibold">{user?.name}</span>
                {user?.role === "admin" && (
                  <Badge bg="warning" text="dark" className="ms-1">
                    Admin
                  </Badge>
                )}
              </span>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={toggleTheme}
                title={theme === "dark" ? "Light mode" : "Dark mode"}
                className="d-inline-flex align-items-center gap-1"
              >
                <span className="material-icons md-18">
                  {theme === "dark" ? "light_mode" : "dark_mode"}
                </span>
                {theme === "dark" ? "Light" : "Dark"}
              </Button>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={() => {
                  setShowCatModal(true);
                  setError("");
                }}
              >
                Categories
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
              >
                Log out
              </Button>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="app-shell">
        {successMsg && (
          <Alert
            variant="success"
            dismissible
            className="toast-alert py-2 mb-3"
            onClose={() => setSuccessMsg("")}
          >
            {successMsg}
          </Alert>
        )}
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError("")} className="py-2 mb-3">
            {error}
          </Alert>
        )}

        <div className="period-bar">
          <ToggleButtonGroup
            type="radio"
            name="period"
            value={period}
            onChange={onPeriodChange}
            className="flex-wrap"
          >
            {["day", "week", "month", "year"].map((p) => (
              <ToggleButton
                key={p}
                id={`period-${p}`}
                value={p}
                variant="outline-secondary"
                className="text-capitalize"
              >
                {p}
              </ToggleButton>
            ))}
            <ToggleButton id="period-custom" value="custom" variant="outline-secondary">
              Custom
            </ToggleButton>
          </ToggleButtonGroup>
          <span className="period-range-label">{rangeLabel}</span>
        </div>

        {period === "custom" && (
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <div>
              <Form.Label className="small mb-1">From</Form.Label>
              <DatePicker
                selected={start}
                onChange={(d) => d && setRange((r) => ({ ...r, start: d }))}
                className="form-control"
                wrapperClassName=""
                dateFormat="MMM d, yyyy"
              />
            </div>
            <div>
              <Form.Label className="small mb-1">To</Form.Label>
              <DatePicker
                selected={end}
                onChange={(d) => d && setRange((r) => ({ ...r, end: d }))}
                className="form-control"
                wrapperClassName=""
                dateFormat="MMM d, yyyy"
              />
            </div>
            <Button variant="outline-primary" size="sm" onClick={refresh} disabled={loading}>
              Apply
            </Button>
          </div>
        )}

        {loading && !summary ? (
          <div className="text-center py-5">
            <Spinner animation="border" size="sm" className="me-2" />
            <span className="text-muted">Loading…</span>
          </div>
        ) : (
          <>
            <div className="statement-box">
              <div className="statement-title">Statement</div>
              <div className="statement-period">{rangeLabel}</div>
              <div className="statement-row statement-row--divider">
                <span className="line-label">Income</span>
                <span className="line-amount line-amount--income">${formatMoney(totalIncome)}</span>
              </div>
              <div className="statement-row">
                <span className="line-label">Expenses</span>
                <span className="line-amount line-amount--expense">${formatMoney(totalExpenses)}</span>
              </div>
              <div className="statement-row statement-net">
                <span className="line-label">Net</span>
                <span
                  className={`line-amount ${
                    net >= 0 ? "line-amount--positive" : "line-amount--negative"
                  }`}
                >
                  {net >= 0 ? "+" : "-"}${formatMoney(Math.abs(net))}
                </span>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header border-0 pb-0">
                <span>Expenses &amp; income</span>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      openNewExpense();
                    }}
                  >
                    + Add expense
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-success"
                    onClick={() => {
                      openNewIncome();
                    }}
                  >
                    + Add income
                  </Button>
                </div>
              </div>
              <div className="px-3 pb-3 pt-2">
                <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
                  <div style={{ minWidth: 160, flex: "1 1 180px" }}>
                    <Form.Label className="small mb-1">Expense category</Form.Label>
                    <Form.Select
                      size="sm"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="">All</option>
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </Form.Select>
                  </div>
                  <div style={{ minWidth: 160, flex: "1 1 180px" }}>
                    <Form.Label className="small mb-1">Income source</Form.Label>
                    <Form.Control
                      size="sm"
                      placeholder="e.g. Salary"
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value)}
                      list="income-filter-sources"
                    />
                    <datalist id="income-filter-sources">
                      {INCOME_SOURCES.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <Button variant="outline-secondary" size="sm" onClick={refresh} disabled={loading}>
                    Refresh
                  </Button>
                </div>

                <h6 className="panel-subheading">Expenses</h6>
                <div
                  className="table-responsive rounded border mb-4"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Table striped hover className="table-app mb-0">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Category</th>
                        <th>Note</th>
                        <th className="text-end">Amount</th>
                        <th className="text-end w-auto"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((ex) => (
                        <tr key={ex._id}>
                          <td className="text-nowrap">{moment(ex.date).format("MMM D")}</td>
                          <td>
                            <Badge
                              pill
                              className="fw-normal border-0"
                              style={{ backgroundColor: ex.category?.color || "var(--muted)" }}
                            >
                              {ex.category?.name}
                            </Badge>
                          </td>
                          <td className="text-muted small text-truncate" style={{ maxWidth: 200 }}>
                            {ex.description || "—"}
                          </td>
                          <td className="text-end fw-semibold text-expense">${formatMoney(ex.amount)}</td>
                          <td className="text-end">
                            <Dropdown align="end">
                              <Dropdown.Toggle variant="outline-secondary" size="sm" className="py-0 border-0">
                                <span className="material-icons md-18">more_horiz</span>
                              </Dropdown.Toggle>
                              <Dropdown.Menu>
                                {ex.receiptPath && (
                                  <Dropdown.Item
                                    as="a"
                                    href={assetUrl(ex.receiptPath)}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Receipt
                                  </Dropdown.Item>
                                )}
                                <Dropdown.Item onClick={() => openEditExpense(ex)}>Edit</Dropdown.Item>
                                <Dropdown.Divider />
                                <Dropdown.Item
                                  className="text-danger"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      kind: "expense",
                                      id: ex._id,
                                      title: "Delete expense?",
                                      detail: `${ex.description || "No note"} · $${formatMoney(ex.amount)}`,
                                    })
                                  }
                                >
                                  Delete
                                </Dropdown.Item>
                              </Dropdown.Menu>
                            </Dropdown>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {expenses.length === 0 && (
                    <div className="empty-inline">No expenses in this range.</div>
                  )}
                </div>

                <h6 className="panel-subheading">Income</h6>
                <div className="table-responsive rounded border" style={{ borderColor: "var(--border)" }}>
                  <Table striped hover className="table-app mb-0">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Source</th>
                        <th>Note</th>
                        <th className="text-end">Amount</th>
                        <th className="text-end w-auto"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {incomes.map((row) => (
                        <tr key={row._id}>
                          <td className="text-nowrap">{moment(row.date).format("MMM D")}</td>
                          <td className="fw-medium">{row.source}</td>
                          <td className="text-muted small text-truncate" style={{ maxWidth: 200 }}>
                            {row.description || "—"}
                          </td>
                          <td className="text-end fw-semibold text-income">${formatMoney(row.amount)}</td>
                          <td className="text-end">
                            <Dropdown align="end">
                              <Dropdown.Toggle variant="outline-secondary" size="sm" className="py-0 border-0">
                                <span className="material-icons md-18">more_horiz</span>
                              </Dropdown.Toggle>
                              <Dropdown.Menu>
                                {row.receiptPath && (
                                  <Dropdown.Item
                                    as="a"
                                    href={assetUrl(row.receiptPath)}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Receipt
                                  </Dropdown.Item>
                                )}
                                <Dropdown.Item onClick={() => openEditIncome(row)}>Edit</Dropdown.Item>
                                <Dropdown.Divider />
                                <Dropdown.Item
                                  className="text-danger"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      kind: "income",
                                      id: row._id,
                                      title: "Delete income?",
                                      detail: `${row.source} · $${formatMoney(row.amount)}`,
                                    })
                                  }
                                >
                                  Delete
                                </Dropdown.Item>
                              </Dropdown.Menu>
                            </Dropdown>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {incomes.length === 0 && (
                    <div className="empty-inline">No income in this range.</div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        show={showExpenseModal}
        onHide={() => !savingExpense && setShowExpenseModal(false)}
        centered
        contentClassName="modal-surface border-0 shadow"
        backdrop={savingExpense ? "static" : true}
      >
        <Modal.Header closeButton={!savingExpense}>
          <Modal.Title>{editingExpense?._id ? "Edit expense" : "New expense"}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={saveExpense}>
          <Modal.Body>
            {editingExpense && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>Amount</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editingExpense.amount}
                      onChange={(e) =>
                        setEditingExpense({ ...editingExpense, amount: e.target.value })
                      }
                    />
                  </InputGroup>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Category</Form.Label>
                  <Form.Select
                    value={editingExpense.category}
                    onChange={(e) =>
                      setEditingExpense({ ...editingExpense, category: e.target.value })
                    }
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Date</Form.Label>
                  <DatePicker
                    selected={editingExpense.date}
                    onChange={(d) => d && setEditingExpense({ ...editingExpense, date: d })}
                    className="form-control"
                    wrapperClassName="w-100"
                    dateFormat="MMM d, yyyy"
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Note</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={editingExpense.description}
                    onChange={(e) =>
                      setEditingExpense({ ...editingExpense, description: e.target.value })
                    }
                  />
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label>Receipt</Form.Label>
                  <Form.Control
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,.webp,.pdf"
                    disabled={savingExpense}
                    onChange={(e) =>
                      setEditingExpense({
                        ...editingExpense,
                        receipt: e.target.files?.[0] || null,
                        clearReceipt: false,
                      })
                    }
                  />
                  {editingExpense.existingReceipt && (
                    <Form.Check
                      className="mt-2"
                      type="checkbox"
                      label="Remove receipt"
                      checked={editingExpense.clearReceipt}
                      onChange={(e) =>
                        setEditingExpense({
                          ...editingExpense,
                          clearReceipt: e.target.checked,
                        })
                      }
                    />
                  )}
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" disabled={savingExpense} onClick={() => setShowExpenseModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingExpense}>
              {savingExpense ? <Spinner size="sm" animation="border" /> : "Save"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={showIncomeModal}
        onHide={() => !savingIncome && setShowIncomeModal(false)}
        centered
        contentClassName="modal-surface border-0 shadow"
        backdrop={savingIncome ? "static" : true}
      >
        <Modal.Header closeButton={!savingIncome}>
          <Modal.Title>{editingIncome?._id ? "Edit income" : "New income"}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={saveIncome}>
          <Modal.Body>
            {editingIncome && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>Amount</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editingIncome.amount}
                      onChange={(e) =>
                        setEditingIncome({ ...editingIncome, amount: e.target.value })
                      }
                    />
                  </InputGroup>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Source</Form.Label>
                  <Form.Control
                    required
                    value={editingIncome.source}
                    onChange={(e) =>
                      setEditingIncome({ ...editingIncome, source: e.target.value })
                    }
                    list="income-modal-sources"
                    placeholder="Salary, Freelance…"
                  />
                  <datalist id="income-modal-sources">
                    {INCOME_SOURCES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Date</Form.Label>
                  <DatePicker
                    selected={editingIncome.date}
                    onChange={(d) => d && setEditingIncome({ ...editingIncome, date: d })}
                    className="form-control"
                    wrapperClassName="w-100"
                    dateFormat="MMM d, yyyy"
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Note</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={editingIncome.description}
                    onChange={(e) =>
                      setEditingIncome({ ...editingIncome, description: e.target.value })
                    }
                  />
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label>Receipt</Form.Label>
                  <Form.Control
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,.webp,.pdf"
                    disabled={savingIncome}
                    onChange={(e) =>
                      setEditingIncome({
                        ...editingIncome,
                        receipt: e.target.files?.[0] || null,
                        clearReceipt: false,
                      })
                    }
                  />
                  {editingIncome.existingReceipt && (
                    <Form.Check
                      className="mt-2"
                      type="checkbox"
                      label="Remove receipt"
                      checked={editingIncome.clearReceipt}
                      onChange={(e) =>
                        setEditingIncome({
                          ...editingIncome,
                          clearReceipt: e.target.checked,
                        })
                      }
                    />
                  )}
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" disabled={savingIncome} onClick={() => setShowIncomeModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingIncome}>
              {savingIncome ? <Spinner size="sm" animation="border" /> : "Save"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={showCatModal}
        onHide={() => !savingCategory && setShowCatModal(false)}
        size="lg"
        centered
        scrollable
        contentClassName="modal-surface border-0 shadow"
      >
        <Modal.Header closeButton={!savingCategory}>
          <Modal.Title>Expense categories</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={saveCategory} className="mb-3 p-3 rounded border" style={{ borderColor: "var(--border)" }}>
            <div className="d-flex flex-wrap gap-2 align-items-end">
              <div className="flex-grow-1" style={{ minWidth: 160 }}>
                <Form.Label className="small">Name</Form.Label>
                <Form.Control
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  required
                  disabled={savingCategory}
                />
              </div>
              <div>
                <Form.Label className="small">Color</Form.Label>
                <Form.Control
                  type="color"
                  value={catForm.color}
                  onChange={(e) => setCatForm({ ...catForm, color: e.target.value })}
                  disabled={savingCategory}
                  title="Color"
                  className="form-control-color"
                />
              </div>
              <Button type="button" variant="outline-secondary" size="sm" onClick={suggestCategoryName}>
                Suggest
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={savingCategory}>
                {editingCat ? "Update" : "Add"}
              </Button>
              {editingCat && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="text-muted"
                  onClick={() => {
                    setEditingCat(null);
                    setCatForm({ name: "", color: "#5b9cfa" });
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </Form>
          <Table size="sm" className="table-app mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th> </th>
                <th className="text-end"> </th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c._id}>
                  <td className="fw-medium">{c.name}</td>
                  <td>
                    <span
                      className="d-inline-block rounded"
                      style={{ width: 20, height: 20, backgroundColor: c.color }}
                    />
                  </td>
                  <td className="text-end text-nowrap">
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      className="me-1"
                      onClick={() => {
                        setEditingCat(c);
                        setCatForm({ name: c.name, color: c.color });
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-danger"
                      onClick={() =>
                        setDeleteConfirm({
                          kind: "category",
                          id: c._id,
                          title: "Delete category?",
                          detail: c.name,
                        })
                      }
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={() => setShowCatModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={Boolean(deleteConfirm)} onHide={() => setDeleteConfirm(null)} centered contentClassName="modal-surface border-0 shadow">
        <Modal.Header closeButton>
          <Modal.Title>{deleteConfirm?.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-0">{deleteConfirm?.detail}</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setDeleteConfirm(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!deleteConfirm) return;
              if (deleteConfirm.kind === "expense") performDeleteExpense(deleteConfirm.id);
              else if (deleteConfirm.kind === "income") performDeleteIncome(deleteConfirm.id);
              else performDeleteCategory(deleteConfirm.id);
            }}
          >
            Delete
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
