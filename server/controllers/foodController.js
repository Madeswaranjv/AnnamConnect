import FoodPost from '../models/FoodPost.js';
import User from '../models/User.js';
import { uploadImageBuffer } from '../config/cloudinary.js';
import {
  AVAILABILITY_WINDOWS,
  FOOD_CATEGORIES,
  FOOD_DIETARY_TYPES,
  FOOD_STATUSES,
  QUANTITY_BANDS,
  SORT_OPTIONS,
  escapeRegex,
  getAvailabilityWindow,
  getQuantityBand,
  parseCoordinates,
} from '../utils/food.js';
import { resolveFoodImage } from '../utils/foodImages.js';
import { emitNearbyFoodNotifications, pushNotification } from '../utils/notifications.js';

const DELIVERY_OPTIONS = ['pickup-only', 'delivery-available', 'flexible'];
const CATEGORY_QUANTITY_LABELS = {
  cooked: 'cooked portions',
  raw: 'ingredient packs',
  packaged: 'packaged units',
  bakery: 'bakery items',
  beverages: 'beverage portions',
  other: 'units',
};

const calculateAverageRating = (ratings = []) => {
  if (!Array.isArray(ratings) || !ratings.length) {
    return 0;
  }

  const sum = ratings.reduce((total, item) => total + (Number(item?.rating) || 0), 0);
  return Number((sum / ratings.length).toFixed(2));
};

const calculateTrustScore = (user = {}) => {
  const averageRating = Number.isFinite(user.averageRating)
    ? user.averageRating
    : calculateAverageRating(user.ratings);
  const stats = user.stats || {};
  const ratingWeight = averageRating * 20;
  const exchangeWeight = Math.min((stats.totalExchanges || 0) * 2, 40);
  const donorWeight = Math.min(stats.successfulDonations || 0, 20);
  return Math.round(ratingWeight + exchangeWeight + donorWeight);
};

const normalizeUserProfile = (user) => {
  if (!user) {
    return null;
  }

  if (typeof user !== 'object') {
    return null;
  }

  const normalizedUser = user.toObject ? user.toObject({ virtuals: true }) : { ...user };
  if (
    !normalizedUser._id &&
    !normalizedUser.id &&
    !normalizedUser.name &&
    !normalizedUser.email &&
    !normalizedUser.role
  ) {
    return null;
  }

  const averageRating = Number.isFinite(normalizedUser.averageRating)
    ? normalizedUser.averageRating
    : calculateAverageRating(normalizedUser.ratings);
  const successfulDonations = normalizedUser.stats?.successfulDonations || 0;

  return {
    ...normalizedUser,
    averageRating,
    isVerifiedDonor:
      typeof normalizedUser.isVerifiedDonor === 'boolean'
        ? normalizedUser.isVerifiedDonor
        : successfulDonations >= 10 && averageRating >= 4.5,
    trustScore:
      typeof normalizedUser.trustScore === 'number'
        ? normalizedUser.trustScore
        : calculateTrustScore({ ...normalizedUser, averageRating }),
  };
};

const normalizeImage = (image) => {
  if (!image) {
    return null;
  }

  if (typeof image === 'string') {
    return { url: image, publicId: '', width: 0, height: 0, format: '', alt: '', source: '' };
  }

  if (typeof image.url !== 'string' || !image.url.trim()) {
    return null;
  }

  return {
    url: image.url,
    publicId: image.publicId || '',
    width: Number(image.width) || 0,
    height: Number(image.height) || 0,
    format: image.format || '',
    alt: image.alt || '',
    source: image.source || '',
  };
};

const parseJsonField = (value, fallback = null) => {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value !== 'string') {
    return value;
  }

  return JSON.parse(value);
};

const buildLocationFromBody = (body) => ({
  address: body.pickupAddress || body.address || '',
  city: body.city || '',
  pincode: body.pincode || '',
  landmark: body.landmark || '',
  lat: body.lat ?? body.latitude ?? null,
  lng: body.lng ?? body.longitude ?? null,
});

const buildFoodProjection = (originCoordinates) => {
  const pipeline = [
    {
      $lookup: {
        from: 'users',
        localField: 'postedBy',
        foreignField: '_id',
        as: 'postedBy',
      },
    },
    {
      $unwind: {
        path: '$postedBy',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'claimedBy',
        foreignField: '_id',
        as: 'claimedBy',
      },
    },
    {
      $unwind: {
        path: '$claimedBy',
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  if (originCoordinates?.length === 2) {
    pipeline.unshift({
      $geoNear: {
        near: {
          type: 'Point',
          coordinates: originCoordinates,
        },
        distanceField: 'distanceMeters',
        spherical: true,
        maxDistance: 25000,
        query: {
          status: { $in: ['available', 'claimed'] },
          moderationStatus: { $ne: 'rejected' },
        },
      },
    });
  }

  pipeline.push({
    $addFields: {
      distanceKm: {
        $cond: [
          { $ifNull: ['$distanceMeters', false] },
          { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
          null,
        ],
      },
    },
  });

  return pipeline;
};

export const syncExpiredPosts = async () => {
  const now = new Date();
  await FoodPost.updateMany(
    {
      status: { $in: ['available', 'claimed'] },
      expiresAt: { $lt: now },
    },
    {
      status: 'archived',
      archivedAt: now,
    },
  );

  await FoodPost.updateMany(
    {
      status: 'available',
      expiresAt: { $gte: now, $lte: new Date(now.getTime() + 2 * 60 * 60 * 1000) },
    },
    {
      isExpiringSoon: true,
      availabilityWindow: 'available-now',
    },
  );
};

const parseFilterQuery = (query) => {
  const filters = {};

  if (query.status) {
    if (!FOOD_STATUSES.includes(query.status)) {
      throw new Error('Invalid status filter');
    }
    filters.status = query.status;
  } else {
    filters.status = 'available';
  }

  if (query.city) {
    filters['location.city'] = new RegExp(escapeRegex(query.city.trim()), 'i');
  }

  if (query.category) {
    if (!FOOD_CATEGORIES.includes(query.category)) {
      throw new Error('Invalid category filter');
    }
    filters.category = query.category;
  }

  if (query.dietaryType) {
    if (!FOOD_DIETARY_TYPES.includes(query.dietaryType)) {
      throw new Error('Invalid dietary type filter');
    }
    filters.dietaryType = query.dietaryType;
  }

  if (query.quantityBand) {
    if (!QUANTITY_BANDS.includes(query.quantityBand)) {
      throw new Error('Invalid quantityBand filter');
    }
    filters.quantityBand = query.quantityBand;
  }

  if (query.availabilityWindow) {
    if (!AVAILABILITY_WINDOWS.includes(query.availabilityWindow)) {
      throw new Error('Invalid availabilityWindow filter');
    }
    filters.availabilityWindow = query.availabilityWindow;
  }

  if (query.search?.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filters.$or = [
      { title: regex },
      { description: regex },
      { 'location.address': regex },
      { 'location.city': regex },
    ];
  }

  filters.moderationStatus = { $ne: 'rejected' };
  return filters;
};

const sortFoodPosts = (items, sortBy = 'recent') => {
  switch (sortBy) {
    case 'nearest':
      return items.sort((a, b) => (a.distanceKm || Number.MAX_SAFE_INTEGER) - (b.distanceKm || Number.MAX_SAFE_INTEGER));
    case 'expiring':
      return items.sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
    case 'highest-rated':
      return items.sort((a, b) => (b.postedBy?.trustScore || 0) - (a.postedBy?.trustScore || 0));
    default:
      return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
};

const normalizeFoodPost = (foodPost) => {
  const normalizedImages = (foodPost.images || []).map(normalizeImage).filter(Boolean);

  return {
    ...(foodPost.toObject ? foodPost.toObject({ virtuals: true }) : foodPost),
    images: normalizedImages,
    imageUrl: normalizedImages[0]?.url || '',
    postedBy: normalizeUserProfile(foodPost.postedBy),
    claimedBy: normalizeUserProfile(foodPost.claimedBy),
  };
};

const uploadIncomingImages = async (req) => {
  if (!req.files?.length) {
    return [];
  }

  return Promise.all(req.files.slice(0, 3).map((file) => uploadImageBuffer(file)));
};

export const getAllFoodPosts = async (req, res, next) => {
  try {
    await syncExpiredPosts();
    const filters = parseFilterQuery(req.query);
    const sortBy = req.query.sortBy || 'recent';

    if (sortBy && !SORT_OPTIONS.includes(sortBy)) {
      res.status(400);
      throw new Error('Invalid sortBy filter');
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radius || 10);
    const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng);

    let results = [];

    if (hasCoordinates) {
      const pipeline = buildFoodProjection([lng, lat]);
      pipeline.push({ $match: filters });
      pipeline.push({
        $match: {
          distanceMeters: { $lte: radiusKm * 1000 },
        },
      });

      results = await FoodPost.aggregate(pipeline);
    } else {
      results = await FoodPost.find(filters)
        .populate('postedBy', 'name email phone role avatarUrl ratings badges stats')
        .populate('claimedBy', 'name email phone role avatarUrl')
        .lean();
    }

    const enriched = sortFoodPosts(results.map(normalizeFoodPost), sortBy);

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    if (error.message.startsWith('Invalid')) {
      res.status(400);
    }
    next(error);
  }
};

export const getNearbyFoodPosts = async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radius || 10);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400);
      throw new Error('lat and lng query params are required');
    }

    const filters = parseFilterQuery(req.query);
    const pipeline = buildFoodProjection([lng, lat]);
    pipeline.push({ $match: filters });
    pipeline.push({
      $match: {
        distanceMeters: { $lte: radiusKm * 1000 },
      },
    });

    const posts = await FoodPost.aggregate(pipeline);

    res.status(200).json({
      success: true,
      count: posts.length,
      data: sortFoodPosts(posts.map(normalizeFoodPost), req.query.sortBy || 'nearest'),
    });
  } catch (error) {
    next(error);
  }
};

export const getFoodSuggestions = async (req, res, next) => {
  try {
    const search = req.query.search?.trim();
    if (!search) {
      res.status(200).json({ success: true, data: [] });
      return;
    }

    const regex = new RegExp(escapeRegex(search), 'i');
    const suggestions = await FoodPost.find(
      {
        status: 'available',
        $or: [{ title: regex }, { 'location.city': regex }, { 'location.address': regex }],
      },
      'title location.city location.address category',
    )
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    res.status(200).json({
      success: true,
      data: suggestions,
    });
  } catch (error) {
    next(error);
  }
};

export const getFoodImagePreview = async (req, res, next) => {
  try {
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : 'other';

    if (!title && !category) {
      res.status(400);
      throw new Error('title or category is required');
    }

    const image = await resolveFoodImage({ title, category });

    res.status(200).json({
      success: true,
      data: image,
    });
  } catch (error) {
    next(error);
  }
};

export const getFoodPostById = async (req, res, next) => {
  try {
    const foodPost = await FoodPost.findById(req.params.id)
      .populate('postedBy', 'name email phone role avatarUrl ratings badges stats')
      .populate('claimedBy', 'name email phone role avatarUrl');

    if (!foodPost) {
      res.status(404);
      throw new Error('Food post not found');
    }

    res.status(200).json({
      success: true,
      data: normalizeFoodPost(foodPost),
    });
  } catch (error) {
    next(error);
  }
};

export const createFoodPost = async (req, res, next) => {
  try {
    if (req.user.role !== 'donor' && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only donors can create food posts');
    }

    const {
      title,
      description,
      quantity,
      quantityValue,
      category,
      dietaryType,
      deliveryOption,
      location,
      expiresAt,
      contact,
      resolvedImageUrl,
      imageUrl,
    } = req.body;

    if (!title || !description || !expiresAt) {
      res.status(400);
      throw new Error('title, description, and expiresAt are required');
    }

    const parsedLocation = parseJsonField(location, buildLocationFromBody(req.body));
    const parsedContact = parseJsonField(contact, {});
    const geo = parseCoordinates(parsedLocation);
    const parsedQuantityValue = Number(quantityValue);
    const normalizedCategory = FOOD_CATEGORIES.includes(category) ? category : 'other';

    if (!parsedLocation.address || !parsedLocation.city) {
      res.status(400);
      throw new Error('location.address and location.city are required');
    }

    if (!Number.isFinite(parsedQuantityValue) || parsedQuantityValue <= 0) {
      res.status(400);
      throw new Error('quantityValue must be a valid positive number');
    }

    if (category && !FOOD_CATEGORIES.includes(category)) {
      res.status(400);
      throw new Error('category is invalid');
    }

    if (dietaryType && !FOOD_DIETARY_TYPES.includes(dietaryType)) {
      res.status(400);
      throw new Error('dietaryType is invalid');
    }

    if (deliveryOption && !DELIVERY_OPTIONS.includes(deliveryOption)) {
      res.status(400);
      throw new Error('deliveryOption is invalid');
    }

    const parsedExpiryDate = new Date(expiresAt);
    if (Number.isNaN(parsedExpiryDate.getTime()) || parsedExpiryDate <= new Date()) {
      res.status(400);
      throw new Error('expiresAt must be a valid future date');
    }

    const finalQuantity =
      typeof quantity === 'string' && quantity.trim()
        ? quantity.trim()
        : `${parsedQuantityValue} ${CATEGORY_QUANTITY_LABELS[normalizedCategory]}`;

    const uploadedImages = await uploadIncomingImages(req);
    const autoResolvedImage =
      uploadedImages.length > 0
        ? null
        : await resolveFoodImage({
            title,
            category: normalizedCategory,
            preferredUrl: resolvedImageUrl || imageUrl || '',
          });

    const foodPost = await FoodPost.create({
      title,
      description,
      quantity: finalQuantity,
      quantityValue: parsedQuantityValue,
      quantityBand: getQuantityBand(parsedQuantityValue),
      category: normalizedCategory,
      dietaryType: FOOD_DIETARY_TYPES.includes(dietaryType) ? dietaryType : 'vegetarian',
      deliveryOption: deliveryOption || 'pickup-only',
      availabilityWindow: getAvailabilityWindow(parsedExpiryDate),
      location: {
        address: parsedLocation.address,
        city: parsedLocation.city,
        pincode: String(parsedLocation.pincode || '')
          .replace(/\D/g, '')
          .slice(0, 10),
        landmark: parsedLocation.landmark || '',
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        coordinates: geo?.coordinates,
      },
      images: uploadedImages.length ? uploadedImages : autoResolvedImage ? [autoResolvedImage] : [],
      postedBy: req.user._id,
      expiresAt: parsedExpiryDate,
      contact: {
        name: parsedContact?.name || req.user.name,
        phone: parsedContact?.phone || req.user.phone,
      },
    });

    const populatedFoodPost = await FoodPost.findById(foodPost._id)
      .populate('postedBy', 'name email phone role avatarUrl ratings badges stats');

    await emitNearbyFoodNotifications(normalizeFoodPost(populatedFoodPost));

    res.status(201).json({
      success: true,
      message: 'Food post created successfully',
      data: normalizeFoodPost(populatedFoodPost),
    });
  } catch (error) {
    next(error);
  }
};

export const updateFoodPost = async (req, res, next) => {
  try {
    const foodPost = await FoodPost.findById(req.params.id);

    if (!foodPost) {
      res.status(404);
      throw new Error('Food post not found');
    }

    if (foodPost.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You can only update your own food posts');
    }

    const incomingLocation = req.body.location ? parseJsonField(req.body.location, null) : null;
    const incomingContact = req.body.contact ? parseJsonField(req.body.contact, null) : null;

    const geo = incomingLocation ? parseCoordinates(incomingLocation) : null;

    if (req.body.title !== undefined) foodPost.title = req.body.title;
    if (req.body.description !== undefined) foodPost.description = req.body.description;
    if (req.body.quantity !== undefined) foodPost.quantity = req.body.quantity;
    if (req.body.quantityValue !== undefined) {
      foodPost.quantityValue = Number(req.body.quantityValue) || foodPost.quantityValue;
      foodPost.quantityBand = getQuantityBand(foodPost.quantityValue);
    }
    if (req.body.category !== undefined && FOOD_CATEGORIES.includes(req.body.category)) {
      foodPost.category = req.body.category;
    }
    if (req.body.dietaryType !== undefined && FOOD_DIETARY_TYPES.includes(req.body.dietaryType)) {
      foodPost.dietaryType = req.body.dietaryType;
    }
    if (req.body.deliveryOption !== undefined) {
      foodPost.deliveryOption = req.body.deliveryOption;
    }
    if (incomingLocation) {
      foodPost.location = {
        ...foodPost.location.toObject(),
        ...incomingLocation,
        lat: geo?.lat ?? foodPost.location.lat,
        lng: geo?.lng ?? foodPost.location.lng,
        coordinates: geo?.coordinates ?? foodPost.location.coordinates,
      };
      if (incomingLocation.pincode !== undefined) {
        foodPost.location.pincode = String(incomingLocation.pincode || '')
          .replace(/\D/g, '')
          .slice(0, 10);
      }
    }
    if (incomingContact) {
      foodPost.contact = {
        ...foodPost.contact.toObject(),
        ...incomingContact,
      };
    }
    if (req.body.expiresAt !== undefined) {
      const parsedExpiryDate = new Date(req.body.expiresAt);
      if (Number.isNaN(parsedExpiryDate.getTime())) {
        res.status(400);
        throw new Error('expiresAt must be a valid date');
      }
      foodPost.expiresAt = parsedExpiryDate;
      foodPost.availabilityWindow = getAvailabilityWindow(parsedExpiryDate);
      foodPost.isExpiringSoon = parsedExpiryDate.getTime() - Date.now() <= 2 * 60 * 60 * 1000;
    }

    const uploadedImages = await uploadIncomingImages(req);
    if (uploadedImages.length) {
      foodPost.images = uploadedImages;
    }

    const updatedFoodPost = await foodPost.save();

    res.status(200).json({
      success: true,
      message: 'Food post updated successfully',
      data: normalizeFoodPost(updatedFoodPost),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteFoodPost = async (req, res, next) => {
  try {
    const foodPost = await FoodPost.findById(req.params.id);

    if (!foodPost) {
      res.status(404);
      throw new Error('Food post not found');
    }

    if (foodPost.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You can only delete your own food posts');
    }

    await foodPost.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Food post deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const claimFoodPost = async (req, res, next) => {
  try {
    if (req.user.role !== 'recipient' && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only recipient users can claim food posts');
    }

    const foodPost = await FoodPost.findById(req.params.id).populate('postedBy', 'name email phone');

    if (!foodPost) {
      res.status(404);
      throw new Error('Food post not found');
    }

    if (foodPost.status !== 'available') {
      res.status(400);
      throw new Error('This food post is no longer available');
    }

    if (foodPost.expiresAt < new Date()) {
      foodPost.status = 'archived';
      foodPost.archivedAt = new Date();
      await foodPost.save();

      res.status(400);
      throw new Error('This food post has expired');
    }

    foodPost.status = 'claimed';
    foodPost.claimedBy = req.user._id;
    foodPost.claimedAt = new Date();

    const claimedFoodPost = await foodPost.save();

    await User.findByIdAndUpdate(req.user._id, {
      $inc: {
        'stats.successfulClaims': 1,
        'stats.totalExchanges': 1,
      },
    });

    await User.findByIdAndUpdate(foodPost.postedBy._id, {
      $inc: {
        'stats.successfulDonations': 1,
        'stats.totalExchanges': 1,
      },
    });

    await pushNotification({
      userId: foodPost.postedBy._id,
      type: 'food_claimed',
      title: 'Your food claim was accepted',
      body: `${req.user.name} claimed ${foodPost.title}.`,
      meta: {
        foodPostId: String(foodPost._id),
        claimedBy: String(req.user._id),
      },
    });

    res.status(200).json({
      success: true,
      message: 'Food post claimed successfully',
      data: normalizeFoodPost(claimedFoodPost),
    });
  } catch (error) {
    next(error);
  }
};
