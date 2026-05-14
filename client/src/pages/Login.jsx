import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Form, Button, Alert, Spinner } from "react-bootstrap";
import { useTheme } from "../context/ThemeContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, from, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Login failed. Please try again."
      );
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
        <h1>Welcome back</h1>
        <p className="subtitle">Sign in with your email to view and manage expenses.</p>
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError("")} className="py-2">
            {error}
          </Alert>
        )}
        <Form onSubmit={handleSubmit} noValidate>
          <Form.Group className="mb-3" controlId="loginEmail">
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
          <Form.Group className="mb-4" controlId="loginPassword">
            <Form.Label>Password</Form.Label>
            <Form.Control
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="current-password"
              placeholder="••••••••"
            />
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
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </Form>
        <p className="text-center mt-4 mb-0 small text-secondary">
          No account? <Link to="/register">Create one</Link>
        </p>
      </div>
    </div>
  );
}
