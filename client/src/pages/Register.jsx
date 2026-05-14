import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Form, Button, Alert, Spinner } from "react-bootstrap";
import { useTheme } from "../context/ThemeContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate("/", { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.msg ||
        "Registration failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell position-relative">
      <Button
        type="button"
        variant="outline-secondary"
        size="sm"
        className="position-absolute top-0 end-0 m-3 rounded-pill px-2"
        onClick={toggleTheme}
        title={theme === "dark" ? "Light mode" : "Dark mode"}
      >
        <span className="material-icons md-18">
          {theme === "dark" ? "light_mode" : "dark_mode"}
        </span>
      </Button>
      <div className="auth-card">
        <div className="auth-card-brand">
          <span className="material-icons" aria-hidden>
            account_balance_wallet
          </span>
          <span className="fw-semibold text-light">Expense Tracker</span>
        </div>
        <h1>Create account</h1>
        <p className="subtitle">
          We will create default categories so you can add expenses right away.
        </p>
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError("")} className="py-2">
            {error}
          </Alert>
        )}
        <Form onSubmit={handleSubmit} noValidate>
          <Form.Group className="mb-3" controlId="regName">
            <Form.Label>Full name</Form.Label>
            <Form.Control
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              placeholder="Your name"
            />
          </Form.Group>
          <Form.Group className="mb-3" controlId="regEmail">
            <Form.Label>Email</Form.Label>
            <Form.Control
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </Form.Group>
          <Form.Group className="mb-4" controlId="regPassword">
            <Form.Label>Password</Form.Label>
            <Form.Control
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="At least 6 characters"
            />
            <Form.Text className="text-secondary">Use at least 6 characters.</Form.Text>
          </Form.Group>
          <Button
            type="submit"
            variant="primary"
            className="w-100 py-2"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Creating account…
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </Form>
        <p className="text-center mt-4 mb-0 small text-secondary">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
