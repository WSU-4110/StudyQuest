
import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import { AuthCard, Notice } from "./AuthCard.jsx";
import { isSupabaseConfigured, setRememberMe, supabase } from "@/lib/supabaseClient";
import { CONFIRM_EMAIL_PATH, getRedirectUrl, RESET_PASSWORD_PATH } from "./authLinks.js";

const MODES = [
    { id: "login", label: "Log in" },
    { id: "signup", label: "Sign up" },
];

export default function App() {
    const navigate = useNavigate();
    const { session } = useAuth();
    const [mode, setMode] = useState("login");
    const [showPassword, setShowPassword] = useState(false);
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [rememberMe, setRememberMeChecked] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);

    const isLogin = mode === "login";
    const passwordId = useId();

    useEffect(() => {
        if (session) {
            navigate("/", { replace: true });
        }
    }, [session, navigate]);

    function switchMode(nextMode) {
        setMode(nextMode);
        setError(null);
        setMessage(null);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setLoading(true);
        setError(null);
        setMessage(null);

        if (!isSupabaseConfigured || !supabase) {
            setError("Supabase is not configured. Copy Frontend/.env.example to Frontend/.env and add your keys.");
            setLoading(false);
            return;
        }

        if (!isLogin) {
            const requestedUsername = username.trim();
            if (!/^[A-Za-z0-9_]{1,18}$/.test(requestedUsername)) {
                setError("Choose a username with 1-18 letters, numbers, or underscores.");
                setLoading(false);
                return;
            }

            const { data: available, error: availabilityError } = await supabase.rpc(
                "is_username_available",
                { p_username: requestedUsername },
            );
            if (availabilityError) {
                setError(availabilityError.message);
                setLoading(false);
                return;
            }
            if (!available) {
                setError("That username is already taken. Please choose another.");
                setLoading(false);
                return;
            }
        }

        if (isLogin) {
            setRememberMe(rememberMe);
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) setError(error.message);
        } else {
            setRememberMe(true);
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        username: username.trim(),
                        display_name: username.trim(),
                    },
                    emailRedirectTo: getRedirectUrl(window.location.origin, CONFIRM_EMAIL_PATH),
                },
            });
            if (error) {
                setError(error.message);
            } else if (!data.session) {
                // Email confirmation is enabled in the Supabase project.
                navigate(CONFIRM_EMAIL_PATH, { state: { email } });
            }
        }

        setLoading(false);
    }

    async function handleForgotPassword() {
        setError(null);
        setMessage(null);
        if (!isSupabaseConfigured || !supabase) {
            setError("Supabase is not configured. Copy Frontend/.env.example to Frontend/.env and add your keys.");
            return;
        }
        if (!email) {
            setError("Enter your email address first, then click \"Forgot password?\".");
            return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: getRedirectUrl(window.location.origin, RESET_PASSWORD_PATH),
        });
        if (error) setError(error.message);
        else setMessage("Password reset link sent. Check your inbox.");
    }

    if (session) {
        return null;
    }

    return (
        <AuthCard title={isLogin ? "Welcome back, hero" : "Begin your adventure"}>
            <div className="auth-modes" role="group" aria-label="Log in or sign up">
                {MODES.map(({ id, label }) => (
                    <button
                        aria-pressed={mode === id}
                        className="auth-mode px-round"
                        key={id}
                        onClick={() => switchMode(id)}
                        type="button"
                    >
                        {label}
                    </button>
                ))}
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
                {!isLogin && (
                    <label className="auth-label">
                        Username
                        <input
                            className="auth-input px-round"
                            autoComplete="username"
                            maxLength={18}
                            name="username"
                            onChange={(e) => setUsername(e.target.value)}
                            pattern="[A-Za-z0-9_]{1,18}"
                            placeholder="QuestingScholar"
                            required
                            value={username}
                            type="text"
                        />
                        <span className="auth-hint">Use 1-18 letters, numbers, or underscores.</span>
                    </label>
                )}

                <label className="auth-label">
                    Email address
                    <input
                        autoComplete="email"
                        className="auth-input px-round"
                        name="email"
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="hero@example.com"
                        required
                        type="email"
                        value={email}
                    />
                </label>

                {/* A separate label, so the buttons aren't read as part of the field's name. */}
                <div className="auth-field">
                    <div className="auth-field-head">
                        <label className="auth-label" htmlFor={passwordId}>
                            Password
                        </label>
                        {isLogin && (
                            <button className="auth-link" onClick={handleForgotPassword} type="button">
                                Forgot password?
                            </button>
                        )}
                    </div>
                    <div className="auth-password">
                        <input
                            autoComplete={isLogin ? "current-password" : "new-password"}
                            className="auth-input px-round"
                            id={passwordId}
                            minLength={8}
                            name="password"
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 8 characters"
                            required
                            type={showPassword ? "text" : "password"}
                            value={password}
                        />
                        <button
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="auth-reveal"
                            onClick={() => setShowPassword((visible) => !visible)}
                            type="button"
                        >
                            {showPassword ? "Hide" : "Show"}
                        </button>
                    </div>
                </div>

                {isLogin && (
                    <label className="auth-check">
                        <input
                            checked={rememberMe}
                            onChange={(e) => setRememberMeChecked(e.target.checked)}
                            type="checkbox"
                        />
                        Keep me logged in
                    </label>
                )}

                {error && <Notice kind="error">{error}</Notice>}
                {message && <Notice kind="ok">{message}</Notice>}

                <button className="pixel-btn pixel-btn--gold" disabled={loading} type="submit">
                    {loading ? "One moment..." : isLogin ? "Continue my quest" : "Create my account"}
                </button>
            </form>
        </AuthCard>
    );
}
