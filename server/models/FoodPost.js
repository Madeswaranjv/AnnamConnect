import mongoose from 'mongoose';

const { Schema } = mongoose;

const imageSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      trim: true,
      default: '',
    },
    width: {
      type: Number,
      default: 0,
    },
    height: {
      type: Number,
      default: 0,
    },
    format: {
      type: String,
      trim: true,
      default: '',
    },
    alt: {
      type: String,
      trim: true,
      default: '',
    },
    source: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false },
);

const locationSchema = new Schema(
  {
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    pincode: {
      type: String,
      trim: true,
      default: '',
    },
    landmark: {
      type: String,
      trim: true,
      default: '',
    },
    lat: {
      type: Number,
      default: null,
    },
    lng: {
      type: Number,
      default: null,
    },
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
  },
  { _id: false },
);

const foodPostSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    quantity: {
      type: String,
      required: [true, 'Quantity is required'],
      trim: true,
    },
    quantityValue: {
      type: Number,
      min: 1,
      default: 1,
    },
    quantityBand: {
      type: String,
      enum: ['1-5', '6-15', '16-50', '50+'],
      default: '1-5',
    },
    category: {
      type: String,
      enum: ['cooked', 'raw', 'packaged', 'bakery', 'beverages', 'other'],
      default: 'other',
    },
    dietaryType: {
      type: String,
      enum: ['vegetarian', 'vegan', 'non-vegetarian', 'jain', 'gluten-free'],
      default: 'vegetarian',
    },
    availabilityWindow: {
      type: String,
      enum: ['available-now', 'today', 'this-week'],
      default: 'today',
    },
    deliveryOption: {
      type: String,
      enum: ['pickup-only', 'delivery-available', 'flexible'],
      default: 'pickup-only',
    },
    location: locationSchema,
    images: [imageSchema],
    postedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'postedBy is required'],
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiry date is required'],
      alias: 'expiryDate',
    },
    status: {
      type: String,
      enum: ['available', 'claimed', 'expired', 'archived'],
      default: 'available',
    },
    isExpiringSoon: {
      type: Boolean,
      default: false,
    },
    isApproved: {
      type: Boolean,
      default: true,
    },
    moderationStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected', 'flagged'],
      default: 'approved',
    },
    flags: [
      {
        reason: { type: String, trim: true, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    contact: {
      name: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    claimedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  },
);

foodPostSchema.index({ 'location.coordinates': '2dsphere' });

const FoodPost = mongoose.model('FoodPost', foodPostSchema);

export default FoodPost;
