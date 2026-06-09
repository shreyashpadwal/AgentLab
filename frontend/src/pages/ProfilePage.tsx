import { useState } from "react";
import { motion } from "framer-motion";
import { useGetCurrentUser, useUpdateProfile } from "@/hooks";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Mail, Calendar, Award, Loader } from "lucide-react";
import toast from "react-hot-toast";

export const ProfilePage = () => {
  const { data: user, isLoading } = useGetCurrentUser();
  const { mutate: updateProfile } = useUpdateProfile();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [isEditing, setIsEditing] = useState(false);

  const handleSave = () => {
    if (!fullName.trim()) {
      toast.error("Full name is required");
      return;
    }

    updateProfile(
      { fullName, avatarUrl },
      {
        onSuccess: () => {
          toast.success("Profile updated!");
          setIsEditing(false);
        },
        onError: () => {
          toast.error("Failed to update profile");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <div>No user data</div>;
  }

  const initials = (user.fullName || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  const createdAt = user.createdAt || new Date().toISOString();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="space-y-6 max-w-3xl"
    >
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Profile</h1>
        <p className="text-muted-foreground mt-1">
          Manage your profile information
        </p>
      </div>

      {/* Profile Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-8">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Avatar Section */}
            <div className="flex flex-col items-center">
              <Avatar className="w-24 h-24 mb-4 border-4 border-primary/20">
                <AvatarImage src={user.avatarUrl} />
                <AvatarFallback className="text-lg font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {isEditing && (
                <div className="w-full max-w-xs">
                  <Label htmlFor="avatar" className="text-xs text-muted-foreground mb-2">
                    Avatar URL
                  </Label>
                  <Input
                    id="avatar"
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}
            </div>

            {/* Profile Details */}
            <div className="flex-1">
              <div className="space-y-4 mb-6">
                <div>
                  <Label className="text-sm text-muted-foreground">Full Name</Label>
                  {isEditing ? (
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-2"
                    />
                  ) : (
                    <p className="text-xl font-semibold text-foreground mt-2">
                      {user.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <Label className="text-sm text-muted-foreground">Email</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <p className="text-foreground">{user.email}</p>
                  </div>
                </div>

                <div>
                  <Label className="text-sm text-muted-foreground">Role</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Award className="w-4 h-4 text-muted-foreground" />
                    <p className="text-foreground capitalize">{user.role}</p>
                  </div>
                </div>

                <div>
                  <Label className="text-sm text-muted-foreground">
                    Member Since
                  </Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <p className="text-foreground">
                      {new Date(createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                {isEditing ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFullName(user.fullName);
                        setAvatarUrl(user.avatarUrl || "");
                        setIsEditing(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSave}>Save Changes</Button>
                  </>
                ) : (
                  <Button onClick={() => setIsEditing(true)}>
                    Edit Profile
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Account Statistics */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h2 className="text-xl font-bold text-foreground mb-4">
          Account Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-4">
            <p className="text-sm text-muted-foreground">Account Type</p>
            <p className="text-lg font-semibold text-foreground mt-1">
              Free Plan
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted-foreground">Account Status</p>
            <p className="text-lg font-semibold text-green-600 dark:text-green-400 mt-1">
              Active
            </p>
          </Card>
        </div>
      </motion.section>
    </motion.div>
  );
};
