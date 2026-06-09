import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/stores/authStore";
import { UserPlus } from "lucide-react";
import toast from "react-hot-toast";

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { register, isLoading, error, clearError } = useAuthStore();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});

  // ─── Clear ALL stale auth state when landing on register ──────────
  useEffect(() => {
    clearError();
    localStorage.removeItem('auth-storage'); // wipe expired JWT tokens
  }, []);


  const validatePassword = (pwd: string) => {
    const requirements = {
      length: pwd.length >= 8,
      uppercase: /[A-Z]/.test(pwd),
      lowercase: /[a-z]/.test(pwd),
      number: /\d/.test(pwd),
      special: /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(pwd),
    };
    return requirements;
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!fullName.trim()) {
      errors.fullName = "Full name is required";
    } else if (fullName.length < 2) {
      errors.fullName = "Name must be at least 2 characters";
    }

    if (!email) {
      errors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Please enter a valid email";
    }

    if (!password) {
      errors.password = "Password is required";
    } else {
      const reqs = validatePassword(password);
      if (!reqs.length) {
        errors.password = "Password must be at least 8 characters";
      } else if (!reqs.uppercase) {
        errors.password = "Password must contain an uppercase letter";
      } else if (!reqs.lowercase) {
        errors.password = "Password must contain a lowercase letter";
      } else if (!reqs.number) {
        errors.password = "Password must contain a number";
      } else if (!reqs.special) {
        errors.password =
          "Password must contain a special character (!@#$%^&*...)";
      }
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await register({
        fullName,
        email,
        password,
        confirmPassword,
      });
      toast.success("Account created successfully!");
      navigate("/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Registration failed");
    }
  };

  const passwordReqs = validatePassword(password);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted flex items-center justify-center p-4">
      {/* Background Elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl p-8 backdrop-blur-sm">
          {/* Header */}
          <div className="mb-8 text-center">
            <motion.div
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200 }}
              className="inline-flex items-center justify-center w-12 h-12 bg-primary/10 rounded-xl mb-4"
            >
              <UserPlus className="w-6 h-6 text-primary" />
            </motion.div>
            <h1 className="text-3xl font-bold text-foreground">Get Started</h1>
            <p className="text-muted-foreground mt-2">
              Create your Data Science workspace
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-lg p-3 mb-6"
            >
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </motion.div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <Label htmlFor="fullName" className="text-sm font-medium mb-2 block">
                Full Name
              </Label>
              <Input
                id="fullName"
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (validationErrors.fullName)
                    setValidationErrors({
                      ...validationErrors,
                      fullName: "",
                    });
                }}
                className={`h-10 ${
                  validationErrors.fullName
                    ? "border-red-500 focus-visible:ring-red-500"
                    : ""
                }`}
                disabled={isLoading}
              />
              {validationErrors.fullName && (
                <p className="text-xs text-red-500 mt-1">
                  {validationErrors.fullName}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <Label htmlFor="email" className="text-sm font-medium mb-2 block">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationErrors.email)
                    setValidationErrors({
                      ...validationErrors,
                      email: "",
                    });
                }}
                className={`h-10 ${
                  validationErrors.email
                    ? "border-red-500 focus-visible:ring-red-500"
                    : ""
                }`}
                disabled={isLoading}
              />
              {validationErrors.email && (
                <p className="text-xs text-red-500 mt-1">
                  {validationErrors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <Label htmlFor="password" className="text-sm font-medium mb-2 block">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password)
                    setValidationErrors({
                      ...validationErrors,
                      password: "",
                    });
                }}
                className={`h-10 ${
                  validationErrors.password
                    ? "border-red-500 focus-visible:ring-red-500"
                    : ""
                }`}
                disabled={isLoading}
              />
              {validationErrors.password && (
                <p className="text-xs text-red-500 mt-1">
                  {validationErrors.password}
                </p>
              )}

              {/* Password Requirements */}
              {password && (
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        passwordReqs.length
                          ? "bg-green-500"
                          : "bg-muted border border-border"
                      }`}
                    >
                      {passwordReqs.length && (
                        <span className="text-white text-[10px]">✓</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">At least 8 characters</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        passwordReqs.uppercase
                          ? "bg-green-500"
                          : "bg-muted border border-border"
                      }`}
                    >
                      {passwordReqs.uppercase && (
                        <span className="text-white text-[10px]">✓</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      One uppercase letter (A-Z)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        passwordReqs.lowercase
                          ? "bg-green-500"
                          : "bg-muted border border-border"
                      }`}
                    >
                      {passwordReqs.lowercase && (
                        <span className="text-white text-[10px]">✓</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      One lowercase letter (a-z)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        passwordReqs.number
                          ? "bg-green-500"
                          : "bg-muted border border-border"
                      }`}
                    >
                      {passwordReqs.number && (
                        <span className="text-white text-[10px]">✓</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">One number (0-9)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        passwordReqs.special
                          ? "bg-green-500"
                          : "bg-muted border border-border"
                      }`}
                    >
                      {passwordReqs.special && (
                        <span className="text-white text-[10px]">✓</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      One special character (!@#$%...)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <Label htmlFor="confirmPassword" className="text-sm font-medium mb-2 block">
                Confirm Password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (validationErrors.confirmPassword)
                    setValidationErrors({
                      ...validationErrors,
                      confirmPassword: "",
                    });
                }}
                className={`h-10 ${
                  validationErrors.confirmPassword
                    ? "border-red-500 focus-visible:ring-red-500"
                    : ""
                }`}
                disabled={isLoading}
              />
              {validationErrors.confirmPassword && (
                <p className="text-xs text-red-500 mt-1">
                  {validationErrors.confirmPassword}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 font-semibold mt-6"
            >
              {isLoading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="px-2 bg-card text-muted-foreground">
                Already have an account?
              </span>
            </div>
          </div>

          {/* Sign In Link */}
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg font-medium text-sm transition-colors"
          >
            Sign In
          </button>

          {/* Footer */}
          <p className="text-xs text-muted-foreground text-center mt-6">
            By creating an account, you agree to our{" "}
            <a href="#" className="text-primary hover:underline">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="#" className="text-primary hover:underline">
              Privacy Policy
            </a>
          </p>
        </div>
      </motion.div>
    </div>
  );
};
