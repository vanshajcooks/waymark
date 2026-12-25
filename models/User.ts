import mongoose, { Schema, models, type Document, type Model } from "mongoose";
import bcrypt from "bcrypt";

export interface IOAuthAccount {
  provider: "github" | "google";
  providerAccountId: string;
}

export interface IUser extends Document {
  username: string;
  email?: string;
  password?: string;
  role: "user" | "admin";
  sessionVersion: number;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  oauthAccounts: IOAuthAccount[];
  createdAt: Date;
  updatedAt: Date;
  comparePassword(enteredPassword: string): Promise<boolean>;
}

const OAuthAccountSchema = new Schema<IOAuthAccount>(
  {
    provider: {
      type: String,
      enum: ["github", "google"],
      required: true,
    },
    providerAccountId: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    // Note: The stricter ^[a-z0-9_-]{3,24}$ regex is enforced only on
    // registration and username-change actions so saving legacy users
    // (e.g. during password reset) never fails validation.
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      select: false,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    sessionVersion: {
      type: Number,
      default: 1,
    },

    displayName: {
      type: String,
      trim: true,
      maxlength: 80,
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 280,
    },

    avatarUrl: {
      type: String,
      trim: true,
    },

    oauthAccounts: {
      type: [OAuthAccountSchema],
      default: [],
    },
  },
  { timestamps: true }
);

// Partial unique index ensures OAuth accounts cannot be linked to multiple users,
// while allowing unlimited users without OAuth accounts (oauthAccounts: []).
UserSchema.index(
  { "oauthAccounts.provider": 1, "oauthAccounts.providerAccountId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      "oauthAccounts.provider": { $type: "string" },
      "oauthAccounts.providerAccountId": { $type: "string" },
    },
  }
);

UserSchema.pre("save", async function () {
  if (!this.password || !this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

UserSchema.methods.comparePassword = async function (
  enteredPassword: string
): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

const User: Model<IUser> =
  (models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);

export default User;
