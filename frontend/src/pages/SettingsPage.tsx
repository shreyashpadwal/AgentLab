import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useThemeStore } from "@/stores/themeStore";
import { useAuthStore } from "@/stores/authStore";
import { Moon, Sun, Monitor, Bell, Lock, LogOut } from "lucide-react";
import toast from "react-hot-toast";

export const SettingsPage = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useThemeStore();
  const { logout } = useAuthStore();
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [projectNotifications, setProjectNotifications] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleChangePassword = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("All fields are required");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    // API call would go here
    toast.success("Password changed successfully!");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to logout?")) {
      logout();
      toast.success("Logged out successfully!");
      navigate("/login");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="space-y-6 max-w-3xl"
    >
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your preferences and account security
        </p>
      </div>

      {/* Appearance Settings */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-6">
          <h2 className="text-xl font-bold text-foreground mb-1">Appearance</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Customize how the app looks for you
          </p>

          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium mb-3 block">
                Theme
              </Label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: "light", label: "Light", icon: Sun },
                  { value: "dark", label: "Dark", icon: Moon },
                  { value: "system", label: "System", icon: Monitor },
                ].map((option) => {
                  const Icon = typeof option.icon === "string" ? null : option.icon;
                  return (
                    <button
                      key={option.value}
                      onClick={() => setTheme(option.value as any)}
                      className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                        theme === option.value
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      {Icon && <Icon className="w-6 h-6 mb-2" />}
                      <span className="text-sm font-medium">
                        {option.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      </motion.section>

      <Separator />

      {/* Notifications */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-1">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Notifications</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Control how you receive notifications
          </p>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
              <div>
                <p className="font-medium text-foreground">
                  Email Notifications
                </p>
                <p className="text-sm text-muted-foreground">
                  Receive important updates via email
                </p>
              </div>
              <Switch
                checked={emailNotifications}
                onCheckedChange={setEmailNotifications}
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
              <div>
                <p className="font-medium text-foreground">
                  Project Notifications
                </p>
                <p className="text-sm text-muted-foreground">
                  Get notified about project updates
                </p>
              </div>
              <Switch
                checked={projectNotifications}
                onCheckedChange={setProjectNotifications}
              />
            </div>
          </div>
        </Card>
      </motion.section>

      <Separator />

      {/* Security */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-1">
            <Lock className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Security</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Manage your password and account security
          </p>

          <div className="space-y-4">
            <div>
              <Label htmlFor="current-pwd" className="text-sm font-medium">
                Current Password
              </Label>
              <Input
                id="current-pwd"
                type="password"
                placeholder="••••••••"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="new-pwd" className="text-sm font-medium">
                New Password
              </Label>
              <Input
                id="new-pwd"
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="confirm-pwd" className="text-sm font-medium">
                Confirm New Password
              </Label>
              <Input
                id="confirm-pwd"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-2"
              />
            </div>

            <Button
              onClick={handleChangePassword}
              className="w-full"
            >
              Update Password
            </Button>
          </div>
        </Card>
      </motion.section>

      <Separator />

      {/* Account Management */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <Card className="p-6 border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/10">
          <div className="flex items-center gap-2 mb-1">
            <LogOut className="w-5 h-5 text-red-500" />
            <h2 className="text-xl font-bold text-red-600 dark:text-red-400">
              Account
            </h2>
          </div>
          <p className="text-sm text-red-600/70 dark:text-red-400/70 mb-6">
            Manage your account
          </p>

          <div className="space-y-3">
            <Button
              onClick={handleLogout}
              variant="destructive"
              className="w-full gap-2"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
            <p className="text-xs text-muted-foreground">
              You will need to log in again to access your account
            </p>
          </div>
        </Card>
      </motion.section>
    </motion.div>
  );
};
