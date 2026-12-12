import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Droplets,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from "lucide-react";

import { useSiteData } from "../context/useSiteData";
import { apiPost } from "../api/client";
import { useAuth } from "../context/useAuth";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./Login.css";

function getDestinationForRole(role, redirectParam) {
  if (role === "admin") return "/admin";
  if (role === "technician") return "/technician";
  if (redirectParam && redirectParam.startsWith("/")) {
    return redirectParam;
  }
  return "/dashboard";
}

function Login() {
  const { businessInfo } = useSiteData();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const redirectParam = searchParams.get("redirect");

  const { user, isAuthenticated, loginWithSession, updateUser } = useAuth();

  const [authMode, setAuthMode] = useState(
    modeParam === "signup" ? "signup" : "signin"
  );
  const [signInMethod, setSignInMethod] = useState("password"); // "password" | "otp"
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState("");
  const [otpHintReason, setOtpHintReason] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [signInData, setSignInData] = useState({
    identifier: "",
    password: "",
  });

  const [otpData, setOtpData] = useState({
    phone: "",
    otpCode: "",
  });

  const [signUpData, setSignUpData] = useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    isExistingCustomer: false,
    existingCustomerNumber: "",
  });

  const [newPasswordData, setNewPasswordData] = useState({
    newPassword: "",
    confirmNewPassword: "",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [authMode]);

  // Redirect already-authenticated users unless they must complete first-time password reset
  useEffect(() => {
    if (isAuthenticated && user && !user.must_change_password) {
      navigate(getDestinationForRole(user.role, redirectParam), {
        replace: true,
      });
    }
  }, [isAuthenticated, user, navigate, redirectParam]);

  function switchMode(nextMode) {
    setAuthMode(nextMode);
    setErrorMessage("");
    setShowPassword(false);
  }

  function switchSignInMethod(method, reason = "") {
    setSignInMethod(method);
    setOtpSent(false);
    setDevOtpHint("");
    setOtpHintReason(reason);
    setErrorMessage("");
    setOtpData((prev) => ({ ...prev, otpCode: "" }));
  }

  function handleSignInChange(event) {
    const { name, value } = event.target;
    setErrorMessage("");
    setSignInData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function handleOtpChange(event) {
    const { name, value } = event.target;
    setErrorMessage("");
    setOtpData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function handleSignUpChange(event) {
    const { name, value, type, checked } = event.target;
    setErrorMessage("");
    setSignUpData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handleNewPasswordChange(event) {
    const { name, value } = event.target;
    setErrorMessage("");
    setNewPasswordData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSignInSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSubmitting(true);

    try {
      const response = await apiPost("/api/auth/login", {
        identifier: signInData.identifier,
        password: signInData.password,
      });

      loginWithSession(response);

      if (!response.user?.must_change_password) {
        navigate(getDestinationForRole(response.user?.role, redirectParam), {
          replace: true,
        });
      }
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!/^[0-9]{10}$/.test(otpData.phone)) {
      setErrorMessage("Please enter a valid 10-digit registered mobile number.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiPost("/api/auth/otp/send", {
        phone: otpData.phone,
      });
      setOtpSent(true);
      setDevOtpHint(response.dev_otp || "");
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtpSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!/^[0-9]{6}$/.test(otpData.otpCode)) {
      setErrorMessage("Please enter the 6-digit OTP.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiPost("/api/auth/otp/verify", {
        phone: otpData.phone,
        otp_code: otpData.otpCode,
      });

      loginWithSession(response);
      navigate(getDestinationForRole(response.user?.role, redirectParam), {
        replace: true,
      });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignUpSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (signUpData.password !== signUpData.confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiPost("/api/auth/register", {
        full_name: signUpData.fullName,
        phone: signUpData.phone,
        email: signUpData.email,
        password: signUpData.password,
        is_existing_customer: signUpData.isExistingCustomer,
        existing_customer_number:
          signUpData.existingCustomerNumber.trim() || null,
      });

      loginWithSession(response);
      navigate(getDestinationForRole(response.user?.role, redirectParam), {
        replace: true,
      });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForcePasswordChange(event) {
    event.preventDefault();
    setErrorMessage("");

    if (newPasswordData.newPassword.length < 8) {
      setErrorMessage("Please choose a password with at least 8 characters.");
      return;
    }

    if (newPasswordData.newPassword !== newPasswordData.confirmNewPassword) {
      setErrorMessage("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiPost("/api/auth/change-password", {
        new_password: newPasswordData.newPassword,
      });

      updateUser(response.user);
      navigate(getDestinationForRole(response.user?.role, redirectParam), {
        replace: true,
      });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const isSignUp = authMode === "signup";
  const mustSetPersonalPassword = Boolean(
    isAuthenticated && user?.must_change_password
  );

  return (
    <>
      <Navbar />

      <main className="auth-page">
        <div className="auth-container">
          <Link to="/" className="auth-back">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Home
          </Link>

          {mustSetPersonalPassword ? (
            /* Mandatory First-Time Password Setup for Legacy Register Customers */
            <div className="auth-card">
              <div className="auth-header">
                <div className="auth-tag">
                  <ShieldCheck size={15} aria-hidden="true" />
                  FIRST-TIME SECURITY SETUP
                </div>

                <h1>Set Your Personal Password</h1>

                <p>
                  Welcome, <strong>{user.full_name}</strong>! Because you signed
                  in with your initial register password, please choose a
                  private password to protect your address, RO units, and
                  service history.
                </p>
              </div>

              {errorMessage && (
                <div className="auth-error" role="alert">
                  {errorMessage}
                </div>
              )}

              <form className="auth-form" onSubmit={handleForcePasswordChange}>
                <div className="auth-group">
                  <label htmlFor="new-password">New Personal Password *</label>
                  <div className="auth-password-wrap">
                    <input
                      id="new-password"
                      name="newPassword"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="Minimum 8 characters"
                      value={newPasswordData.newPassword}
                      onChange={handleNewPasswordChange}
                      required
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <EyeOff size={17} aria-hidden="true" />
                      ) : (
                        <Eye size={17} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="auth-group">
                  <label htmlFor="confirm-new-password">
                    Confirm New Password *
                  </label>
                  <input
                    id="confirm-new-password"
                    name="confirmNewPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Re-enter your new password"
                    value={newPasswordData.confirmNewPassword}
                    onChange={handleNewPasswordChange}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="auth-submit-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? "Saving Password..."
                    : "Save Password & Continue to Dashboard"}
                </button>
              </form>
            </div>
          ) : (
            <div className="auth-card">
              <div className="auth-header">
                <div className="auth-tag">
                  <Droplets size={15} aria-hidden="true" />
                  EMPEE AQUA PORTAL
                </div>

                <h1>
                  {isSignUp
                    ? "Create Your Customer Account"
                    : "Sign In to Empee Aqua"}
                </h1>

                <p>
                  {isSignUp
                    ? "Manage your domestic or commercial RO units, track service requests, view AMC & warranty details, and pay service bills online."
                    : "Access your registered water purifiers, service history, warranty status, and active service requests."}
                </p>
              </div>

              {/* Primary Mode Switcher Tabs */}
              <div
                className="auth-tabs"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSignUp}
                  className={`auth-tab ${!isSignUp ? "active" : ""}`}
                  onClick={() => switchMode("signin")}
                >
                  <LogIn size={16} aria-hidden="true" />
                  Sign In
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={isSignUp}
                  className={`auth-tab ${isSignUp ? "active" : ""}`}
                  onClick={() => switchMode("signup")}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  Create Account
                </button>
              </div>

              {errorMessage && (
                <div className="auth-error" role="alert">
                  {errorMessage}
                </div>
              )}

              {!isSignUp ? (
                <>
                  {/* Sign In Method Sub-Toggle: Password vs OTP */}
                  <div
                    className="auth-method-bar"
                    role="group"
                    aria-label="Sign in method"
                  >
                    <button
                      type="button"
                      className={`auth-method-btn ${
                        signInMethod === "password" ? "active" : ""
                      }`}
                      onClick={() => switchSignInMethod("password")}
                    >
                      <KeyRound size={14} aria-hidden="true" />
                      Customer ID / Password
                    </button>

                    <button
                      type="button"
                      className={`auth-method-btn ${
                        signInMethod === "otp" ? "active" : ""
                      }`}
                      onClick={() => switchSignInMethod("otp")}
                    >
                      <Smartphone size={14} aria-hidden="true" />
                      Login via Mobile OTP
                    </button>
                  </div>

                  {signInMethod === "password" ? (
                    /* Password / Customer ID Sign In Form */
                    <form className="auth-form" onSubmit={handleSignInSubmit}>
                      <div className="auth-group">
                        <label htmlFor="signin-identifier">
                          Customer Number, Mobile Number, or Email *
                        </label>
                        <input
                          id="signin-identifier"
                          name="identifier"
                          type="text"
                          autoComplete="username"
                          placeholder="e.g., Customer No., 10-digit mobile, or email"
                          value={signInData.identifier}
                          onChange={handleSignInChange}
                          required
                        />
                      </div>

                      <div className="auth-group">
                        <div className="auth-label-row">
                          <label htmlFor="signin-password">Password *</label>
                          <button
                            type="button"
                            className="auth-forgot-link"
                            onClick={() =>
                              switchSignInMethod(
                                "otp",
                                "Forgot your password or lost your Customer Number? Verify using your registered mobile number below."
                              )
                            }
                          >
                            Forgot password / Login via OTP
                          </button>
                        </div>

                        <div className="auth-password-wrap">
                          <input
                            id="signin-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={signInData.password}
                            onChange={handleSignInChange}
                            required
                          />
                          <button
                            type="button"
                            className="auth-eye-btn"
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            onClick={() => setShowPassword((prev) => !prev)}
                          >
                            {showPassword ? (
                              <EyeOff size={17} aria-hidden="true" />
                            ) : (
                              <Eye size={17} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Dedicated Helper Note for Existing Register Customers */}
                      <div className="auth-legacy-note">
                        <Info size={17} aria-hidden="true" />
                        <div>
                          <strong>Existing Register Customer?</strong>
                          <p>
                            Sign in directly using{" "}
                            <button
                              type="button"
                              className="auth-inline-link"
                              onClick={() => switchSignInMethod("otp")}
                            >
                              Mobile OTP
                            </button>
                            , or enter your <strong>Customer Number</strong> as
                            ID and your{" "}
                            <strong>
                              Customer Number + name in lowercase
                            </strong>{" "}
                            (no spaces) as your initial password (you will be
                            asked to set a personal password on first sign-in).
                            Lost your Customer Number? Use{" "}
                            <button
                              type="button"
                              className="auth-inline-link"
                              onClick={() =>
                                switchSignInMethod(
                                  "otp",
                                  "Lost your Customer Number? Enter your registered mobile number to sign in via OTP."
                                )
                              }
                            >
                              Login via OTP
                            </button>{" "}
                            with your registered phone number.
                          </p>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="auth-submit-btn"
                        disabled={submitting}
                      >
                        {submitting ? "Signing In..." : "Sign In"}
                      </button>

                      <p className="auth-switch-prompt">
                        New to {businessInfo.shortName}?{" "}
                        <button
                          type="button"
                          onClick={() => switchMode("signup")}
                          className="auth-inline-link"
                        >
                          Create a customer account
                        </button>
                      </p>
                    </form>
                  ) : (
                    /* Mobile OTP Sign In / Recovery Flow */
                    <form
                      className="auth-form"
                      onSubmit={
                        otpSent ? handleVerifyOtpSubmit : handleSendOtp
                      }
                    >
                      {otpHintReason && (
                        <div className="auth-otp-hint">
                          <Info size={16} aria-hidden="true" />
                          <span>{otpHintReason}</span>
                        </div>
                      )}

                      <div className="auth-group">
                        <label htmlFor="otp-phone">
                          Registered Mobile Number *
                        </label>
                        <input
                          id="otp-phone"
                          name="phone"
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          autoComplete="tel"
                          placeholder="Enter 10-digit registered mobile number"
                          value={otpData.phone}
                          onChange={handleOtpChange}
                          disabled={otpSent}
                          required
                        />
                      </div>

                      {otpSent && (
                        <div className="auth-group">
                          <div className="auth-label-row">
                            <label htmlFor="otp-code">
                              Enter 6-Digit OTP *
                            </label>
                            <button
                              type="button"
                              className="auth-forgot-link"
                              onClick={() => {
                                setOtpSent(false);
                                setDevOtpHint("");
                                setOtpData((prev) => ({
                                  ...prev,
                                  otpCode: "",
                                }));
                              }}
                            >
                              Change mobile number
                            </button>
                          </div>

                          <input
                            id="otp-code"
                            name="otpCode"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]{6}"
                            maxLength={6}
                            autoComplete="one-time-code"
                            placeholder="Enter 6-digit OTP"
                            value={otpData.otpCode}
                            onChange={handleOtpChange}
                            required
                          />
                          <span className="auth-field-hint">
                            {devOtpHint
                              ? `Dev OTP: ${devOtpHint}`
                              : "Check your Flask server terminal logs for the 6-digit OTP in local development."}
                          </span>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="auth-submit-btn"
                        disabled={submitting}
                      >
                        {submitting
                          ? "Please wait..."
                          : otpSent
                            ? "Verify OTP & Sign In"
                            : "Send OTP"}
                      </button>

                      <p className="auth-switch-prompt">
                        Prefer password login?{" "}
                        <button
                          type="button"
                          onClick={() => switchSignInMethod("password")}
                          className="auth-inline-link"
                        >
                          Sign in with Customer ID / Password
                        </button>
                      </p>
                    </form>
                  )}
                </>
              ) : (
                /* Create Account Form */
                <form className="auth-form" onSubmit={handleSignUpSubmit}>
                  <div className="auth-group">
                    <label htmlFor="signup-fullName">Full Name *</label>
                    <input
                      id="signup-fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={signUpData.fullName}
                      onChange={handleSignUpChange}
                      required
                    />
                  </div>

                  <div className="auth-row">
                    <div className="auth-group">
                      <label htmlFor="signup-phone">Mobile Number *</label>
                      <input
                        id="signup-phone"
                        name="phone"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        maxLength={10}
                        autoComplete="tel"
                        placeholder="10-digit mobile number"
                        value={signUpData.phone}
                        onChange={handleSignUpChange}
                        required
                      />
                    </div>

                    <div className="auth-group">
                      <label htmlFor="signup-email">Email Address *</label>
                      <input
                        id="signup-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={signUpData.email}
                        onChange={handleSignUpChange}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-row">
                    <div className="auth-group">
                      <label htmlFor="signup-password">Create Password *</label>
                      <div className="auth-password-wrap">
                        <input
                          id="signup-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          minLength={8}
                          placeholder="Minimum 8 characters"
                          value={signUpData.password}
                          onChange={handleSignUpChange}
                          required
                        />
                        <button
                          type="button"
                          className="auth-eye-btn"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowPassword((prev) => !prev)}
                        >
                          {showPassword ? (
                            <EyeOff size={17} aria-hidden="true" />
                          ) : (
                            <Eye size={17} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="auth-group">
                      <label htmlFor="signup-confirmPassword">
                        Confirm Password *
                      </label>
                      <input
                        id="signup-confirmPassword"
                        name="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Re-enter password"
                        value={signUpData.confirmPassword}
                        onChange={handleSignUpChange}
                        required
                      />
                    </div>
                  </div>

                  {/* Existing Customer Record Linking Option */}
                  <div className="auth-existing-box">
                    <label className="auth-checkbox-label">
                      <input
                        type="checkbox"
                        name="isExistingCustomer"
                        checked={signUpData.isExistingCustomer}
                        onChange={handleSignUpChange}
                      />
                      <span>
                        <ShieldCheck size={16} aria-hidden="true" />
                        I already have an RO installed or serviced by{" "}
                        {businessInfo.shortName}
                      </span>
                    </label>

                    {signUpData.isExistingCustomer && (
                      <div className="auth-group auth-existing-input">
                        <label htmlFor="signup-existingCustomerNumber">
                          Customer Number (Optional — helps link your past
                          records faster)
                        </label>
                        <input
                          id="signup-existingCustomerNumber"
                          name="existingCustomerNumber"
                          type="text"
                          placeholder="Enter your customer number if available"
                          value={signUpData.existingCustomerNumber}
                          onChange={handleSignUpChange}
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="auth-submit-btn"
                    disabled={submitting}
                  >
                    {submitting
                      ? "Creating Account..."
                      : "Create Customer Account"}
                  </button>

                  <p className="auth-switch-prompt">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("signin")}
                      className="auth-inline-link"
                    >
                      Sign in here
                    </button>
                  </p>
                </form>
              )}

              <div className="auth-security-note">
                <Lock size={14} aria-hidden="true" />
                <span>
                  Customer records are linked only after identity verification
                  to protect your personal details and service history.
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Login;