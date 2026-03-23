import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAppState } from "../hooks/useAppState";

const SPORT_CATEGORIES = [
  "Athletics / Track & Field",
  "Basketball",
  "Football / Soccer",
  "Swimming",
  "Gymnastics",
  "Weightlifting",
  "Martial Arts",
  "Tennis",
  "Cycling",
  "General Fitness",
  "Other",
];

export function Profile() {
  const { profile, saveProfile, records } = useAppState();
  const [name, setName] = useState(profile?.name ?? "");
  const [age, setAge] = useState(profile?.age ?? "");
  const [sportCategory, setSportCategory] = useState(
    profile?.sportCategory ?? "",
  );
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setAge(profile.age);
      setSportCategory(profile.sportCategory);
      setBio(profile.bio);
    }
  }, [profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaveState("saving");
    setTimeout(() => {
      saveProfile({ name: name.trim(), age, sportCategory, bio });
      setSaveState("saved");
      toast.success("Profile saved!");
      setTimeout(() => setSaveState("idle"), 2000);
    }, 600);
  };

  const totalSessions = records.length;

  return (
    <div className="px-4 pt-6 pb-8">
      <h1 className="text-2xl font-bold mb-1">Profile</h1>
      <p className="text-sm text-muted-foreground mb-6">Your athlete profile</p>

      {/* Avatar placeholder */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center text-2xl font-bold text-accent-foreground">
          {name ? name[0].toUpperCase() : "?"}
        </div>
        <div>
          <p className="font-semibold">{name || "Anonymous Athlete"}</p>
          <p className="text-sm text-muted-foreground">
            {totalSessions} sessions recorded
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <div>
          <label
            className="block text-xs font-medium text-muted-foreground mb-1.5"
            htmlFor="profile-name"
          >
            Full Name *
          </label>
          <input
            id="profile-name"
            data-ocid="profile.name.input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Johnson"
            className="w-full h-11 px-3 border border-input rounded-lg text-sm bg-card focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-shadow"
            required
          />
        </div>

        <div>
          <label
            className="block text-xs font-medium text-muted-foreground mb-1.5"
            htmlFor="profile-age"
          >
            Age
          </label>
          <input
            id="profile-age"
            data-ocid="profile.age.input"
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="22"
            min="5"
            max="100"
            className="w-full h-11 px-3 border border-input rounded-lg text-sm bg-card focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-shadow"
          />
        </div>

        <div>
          <label
            className="block text-xs font-medium text-muted-foreground mb-1.5"
            htmlFor="profile-sport"
          >
            Sport Category
          </label>
          <select
            id="profile-sport"
            data-ocid="profile.sport.select"
            value={sportCategory}
            onChange={(e) => setSportCategory(e.target.value)}
            className="w-full h-11 px-3 border border-input rounded-lg text-sm bg-card focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-shadow appearance-none"
          >
            <option value="">Select a sport...</option>
            {SPORT_CATEGORIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="block text-xs font-medium text-muted-foreground mb-1.5"
            htmlFor="profile-bio"
          >
            Bio
          </label>
          <textarea
            id="profile-bio"
            data-ocid="profile.bio.textarea"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A few words about your training..."
            rows={3}
            className="w-full px-3 py-2.5 border border-input rounded-lg text-sm bg-card focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-shadow resize-none"
          />
        </div>

        <button
          data-ocid="profile.submit_button"
          type="submit"
          disabled={saveState === "saving"}
          className="h-12 bg-primary text-primary-foreground rounded-lg font-semibold text-sm mt-2 active:scale-95 transition-all disabled:opacity-60"
        >
          {saveState === "saving"
            ? "Saving..."
            : saveState === "saved"
              ? "Saved!"
              : "Save Profile"}
        </button>
      </form>
    </div>
  );
}
