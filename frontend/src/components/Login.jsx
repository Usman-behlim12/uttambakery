import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, LockKeyhole, Phone, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isChemburOnlyUser } from "../utils/auth";
import "../css/Login.css";

const Login = () => {
    const { login } = useAuth();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [number, setNumber] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage("");

        if (!name.trim() || !number.trim()) {
            setErrorMessage("Please enter both Name and Number.");
            return;
        }

        setSubmitting(true);

        try {
            const { session } = await login({ name, number });
            navigate(
                isChemburOnlyUser(session) ? "/admin/chembur" : "/admin",
                {
                    replace: true
                }
            );
        } catch (error) {
            setErrorMessage(
                error.message || "Login failed. Please check your details."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-brand">
                    <div className="login-brand-logo">U</div>
                    <div>
                        <h1>Uttam Bakery</h1>
                        <p>Management System • Sign In</p>
                    </div>
                </div>

                <div className="login-intro">
                    <span className="login-badge">
                        <LockKeyhole size={14} />
                        JWT Session Protected
                    </span>
                    <h2>Welcome Back</h2>
                    <p>Enter your registered name and number to continue.</p>
                </div>

                {errorMessage && (
                    <div className="login-error" role="alert">
                        {errorMessage}
                    </div>
                )}

                <form className="login-form" onSubmit={handleSubmit}>
                    <div className="login-field">
                        <label htmlFor="login-name">Name *</label>
                        <div className="login-input-wrap">
                            <User size={17} className="login-input-icon" />
                            <input
                                id="login-name"
                                type="text"
                                placeholder="Enter your name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoComplete="name"
                                required
                            />
                        </div>
                    </div>

                    <div className="login-field">
                        <label htmlFor="login-number">Number *</label>
                        <div className="login-input-wrap">
                            <Phone size={17} className="login-input-icon" />
                            <input
                                id="login-number"
                                type="text"
                                inputMode="numeric"
                                placeholder="Enter your number"
                                value={number}
                                onChange={(e) => setNumber(e.target.value)}
                                autoComplete="tel"
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="login-submit-btn"
                        disabled={submitting}
                    >
                        {submitting ? "Signing in..." : "Login"}
                    </button>
                </form>

                <div className="login-back-home">
                    <Link to="/">
                        <ArrowLeft size={15} />
                        Back to Home
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default Login;
