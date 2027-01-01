import { useState } from "react";

function Login({ onBack }) {
  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;

    setForm({
      ...form,
      [name]: value
    });
  }
async function handleSubmit(e) {
  e.preventDefault();
  setError("");
  if (!form.email.trim() || !form.password) {
    setError("Please fill in all fields.");
    return;
  }
  if (!e.currentTarget.checkValidity()) {
    setError("Please enter a valid email address.");
    return;
  }
  try {
    const res = await fetch('http://localhost:5000/api/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email.trim(), password: form.password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');

    // Save token - this is what Booking reads!
    localStorage.setItem('token', data.token);
    if (data.user) localStorage.setItem('user', JSON.stringify(data.user));

    alert('Logged in! Now go to Dashboard and Book!');
    if (onBack) onBack();
  } catch (err) {
    setError(err.message);
  }
}

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>Welcome Back </h2>
        <p>Login to your EventHub account</p>

        <label htmlFor="Login-email">Email</label>
        <input
          id="Login-email"
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={254}
          value={form.email}
          onChange={handleChange}
        />

        <label htmlFor="Login-password">Password</label>
        <input
          id="Login-password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={handleChange}
        />

        {error && <p className="error" role="alert">{error}</p>}

        <button type="submit">Login</button>

        <button
          type="button"
          className="back-btn"
          onClick={onBack}
        >
          Back to Home
        </button>
      </form>
    </main>
  );
}

export default Login;
export function Signup({ onBack }) {
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        role: "attendee"
    });

    const [error, setError] = useState("");

    function handleChange(e) {
        const { name, value } = e.target;

        setForm({
            ...form,
            [name]: value
        });
    }

    function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (!form.name.trim()) {
            setError("Please enter your name.");
            return;
        }

        if (!e.currentTarget.checkValidity()) {
            setError("Please complete all fields correctly.");
            return;
        }

        if (form.password.length < 12) {
            setError("Password must have at least 12 characters.");
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (!["attendee", "organiser"].includes(form.role)) {
            setError("Please select a valid account type.");
            return;
        }

        // Backend registration will be connected later.
        setError("Registration is not connected to the server yet.");
    }

    return (
        <main className="auth-page">
            <form className="auth-card" onSubmit={handleSubmit}>
                <h2>Create Account </h2>
                <p>Join EventHub today</p>

                <label htmlFor="Signup-name">Full Name</label>
                <input
                    id="Signup-name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={handleChange} />

                <label htmlFor="Signup-email">Email</label>
                <input
                    id="Signup-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={form.email}
                    onChange={handleChange} />

                <label htmlFor="Signup-password">Password</label>
                <input
                    id="Signup-password"
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    value={form.password}
                    onChange={handleChange} />

                <label htmlFor="signup-confirm">Confirm Password</label>
                <input
                    id="signup-confirm"
                    type="password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    value={form.confirmPassword}
                    onChange={handleChange} />

                <label htmlFor="Signup-role">Account Type</label>
                <select
                    id="Signup-role"
                    name="role"
                    value={form.role}
                    onChange={handleChange}
                >
                    <option value="attendee">Attendee</option>
                    <option value="organiser">Organiser</option>
                </select>

                {error && <p className="error" role="alert">{error}</p>}

                <button type="submit">Create Account</button>

                <button
                    type="button"
                    className="back-btn"
                    onClick={onBack}
                >
                    Back to Home
                </button>
            </form>
        </main>
    );
}
