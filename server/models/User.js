import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const transformUser = (_, ret) => {
  delete ret.password;
  delete ret.__v;
  delete ret.refreshTokens;
  delete ret.passwordResetToken;
  delete ret.passwordResetExpiresAt;
  delete ret.emailVerificationToken;
  delete ret.emailVerificationExpiresAt;
  return ret;
};

const ratingSchema = new Schema(
  {
    ratedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
      trim: true,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const badgeSchema = new Schema(
  {
    code: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    awardedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const savedSearchSchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
      required: true,
    },
    filters: {
      category: { type: String, trim: true, default: '' },
      dietaryType: { type: String, trim: true, default: '' },
      quantityBand: { type: String, trim: true, default: '' },
      availabilityWindow: { type: String, trim: true, default: '' },
      search: { type: String, trim: true, default: '' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const locationSchema = new Schema(
  {
    address: { type: String, trim: true, default: '' },
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: undefined,
      validate: {
        validator: (value) => !value || value.length === 2,
        message: 'Location coordinates must contain longitude and latitude',
      },
    },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      trim: true,
    },
    role: {
      type: String,
      enum: ['donor', 'recipient', 'volunteer', 'admin'],
      default: 'recipient',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    language: {
      type: String,
      enum: ['en', 'ta', 'hi'],
      default: 'en',
    },
    savedLocation: {
      type: locationSchema,
      default: undefined,
    },
    savedRadiusKm: {
      type: Number,
      min: 1,
      max: 25,
      default: 10,
    },
    savedSearches: [savedSearchSchema],
    ratings: [ratingSchema],
    badges: [badgeSchema],
    stats: {
      successfulDonations: { type: Number, default: 0 },
      successfulClaims: { type: Number, default: 0 },
      volunteerSessions: { type: Number, default: 0 },
      volunteerHours: { type: Number, default: 0 },
      totalExchanges: { type: Number, default: 0 },
    },
    notificationPreferences: {
      pushEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: true },
    },
    refreshTokens: [
      {
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    passwordResetToken: { type: String, default: '' },
    passwordResetExpiresAt: { type: Date, default: null },
    emailVerificationToken: { type: String, default: '' },
    emailVerificationExpiresAt: { type: Date, default: null },
    isEmailVerified: { type: Boolean, default: false },
    googleId: { type: String, trim: true, default: '' },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: transformUser,
    },
    toObject: {
      virtuals: true,
      transform: transformUser,
    },
  },
);

userSchema.index({ 'savedLocation.coordinates': '2dsphere' });

userSchema.virtual('id').get(function idVirtual() {
  return this._id.toHexString();
});

userSchema.virtual('averageRating').get(function averageRating() {
  if (!this.ratings?.length) {
    return 0;
  }

  const average = this.ratings.reduce((sum, item) => sum + item.rating, 0) / this.ratings.length;
  return Number(average.toFixed(2));
});

userSchema.virtual('isVerifiedDonor').get(function isVerifiedDonor() {
  return this.stats?.successfulDonations >= 10 && this.averageRating >= 4.5;
});

userSchema.virtual('trustScore').get(function trustScore() {
  const ratingWeight = this.averageRating * 20;
  const exchangeWeight = Math.min((this.stats?.totalExchanges || 0) * 2, 40);
  const donorWeight = Math.min(this.stats?.successfulDonations || 0, 20);
  return Math.round(ratingWeight + exchangeWeight + donorWeight);
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function matchPassword(plainTextPassword) {
  return bcrypt.compare(plainTextPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
