import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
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

import { businessInfo } from "../data/businessInfo";
import Navbar from "../components/Navbar";
import "./Login.css";

function Login() {
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const redirectParam = searchParams.get("redirect");

  const [authMode, setAuthMode] = useState(
    modeParam === "signup" ? "signup" : "signin"
  );
  const [signInMethod, setSignInMethod] = useState("password"); // "password" | "otp"
  const [otpSent, setOtpSent] = useState(false);
  const [otpHintReason, setOtpHintReason] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [authResult, setAuthResult] = useState(null);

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

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [authMode]);

  function switchMode(nextMode) {
    setAuthMode(nextMode);
    setErrorMessage("");
    setShowPassword(false);
    setAuthResult(null);
  }

  function switchSignInMethod(method, reason = "") {
    setSignInMethod(method);
    setOtpSent(false);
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

  function handleSignInSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    // Backend authentication, legacy initial-password check (forcing reset on first login),
    // and role routing (Customer / Technician / Admin) will be connected in Phase 2.
    setAuthResult({
      action: "signin",
      method: "password",
      identifier: signInData.identifier,
      redirectTarget: redirectParam || "/dashboard",
    });
  }

  function handleSendOtp(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!/^[0-9]{10}$/.test(otpData.phone)) {
      setErrorMessage("Please enter a valid 10-digit registered mobile number.");
      return;
    }

    // Backend SMS/WhatsApp OTP dispatch will be connected in Phase 2.
    setOtpSent(true);
  }

  function handleVerifyOtpSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!/^[0-9]{4,6}$/.test(otpData.otpCode)) {
      setErrorMessage("Please enter the 6-digit OTP sent to your mobile.");
      return;
    }

    setAuthResult({
      action: "signin",
      method: "otp",
      identifier: otpData.phone,
      redirectTarget: redirectParam || "/dashboard",
    });
  }

  function handleSignUpSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (signUpData.password !== signUpData.confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter carefully.");
      return;
    }

    // Backend account creation & optional legacy customer verification link
    // will be connected in Phase 2.
    setAuthResult({
      action: "signup",
      fullName: signUpData.fullName,
      email: signUpData.email,
      phone: signUpData.phone,
      isExistingCustomer: signUpData.isExistingCustomer,
      existingCustomerNumber: signUpData.existingCustomerNumber.trim() || null,
      redirectTarget: redirectParam || "/dashboard",
    });
  }

  const isSignUp = authMode === "signup";

  return (
    <>
      <Navbar />

      <main className="auth-page">
        <div className="auth-container">
          <Link to="/" className="auth-back">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Home
          </Link>

          {authResult ? (
            <section className="auth-success-card">
              <CheckCircle size={52} aria-hidden="true" />

              <h1>
                {authResult.action === "signup"
                  ? "Registration Form Validated"
                  : authResult.method === "otp"
                    ? "OTP Sign-In Validated"
                    : "Sign-In Form Validated"}
              </h1>

              <p className="auth-success-lead">
                Frontend validation passed. Live authentication, role-based
                dashboards (Customer, Technician, and Admin), and session
                redirects to <strong>{authResult.redirectTarget}</strong> will
                be enabled once the Flask backend is connected.
              </p>

              {authResult.action === "signup" &&
                authResult.isExistingCustomer && (
                  <div className="auth-link-notice">
                    <ShieldCheck size={19} aria-hidden="true" />
                    <span>
                      Existing customer linking requested
                      {authResult.existingCustomerNumber
                        ? ` (Customer #${authResult.existingCustomerNumber})`
                        : ""}
                      . Your profile will be matched and verified against{" "}
                      {businessInfo.shortName}&apos;s customer records once
                      backend services are active.
                    </span>
                  </div>
                )}

              <div className="auth-success-actions">
                <Link to="/" className="auth-primary-btn">
                  Return to Home
                </Link>

                {redirectParam === "/dashboard/services" && (
                  <Link to="/book-service" className="auth-secondary-btn">
                    Back to Service Options
                  </Link>
                )}
              </div>
            </section>
          ) : (
            <div className="auth-card">
              <div className="auth-header">
                <div className="auth-tag">
                  <Droplets size={15} aria-hidden="true" />
                  EMPEE AQUA CUSTOMER PORTAL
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

                      <button type="submit" className="auth-submit-btn">
                        Sign In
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
                            pattern="[0-9]{4,6}"
                            maxLength={6}
                            autoComplete="one-time-code"
                            placeholder="Enter 6-digit OTP"
                            value={otpData.otpCode}
                            onChange={handleOtpChange}
                            required
                          />
                          <span className="auth-field-hint">
                            OTP verification will send a real SMS/WhatsApp code
                            once backend integration is connected.
                          </span>
                        </div>
                      )}

                      <button type="submit" className="auth-submit-btn">
                        {otpSent ? "Verify OTP & Sign In" : "Send OTP"}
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

                  <button type="submit" className="auth-submit-btn">
                    Create Customer Account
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
    </>
  );
}

export default Login;