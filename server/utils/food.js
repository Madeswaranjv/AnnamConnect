const dietaryTypes = ['vegetarian', 'vegan', 'non-vegetarian', 'jain', 'gluten-free'];
const categories = ['cooked', 'raw', 'packaged', 'bakery', 'beverages', 'other'];
const statuses = ['available', 'claimed', 'expired', 'archived'];
const quantityBands = ['1-5', '6-15', '16-50', '50+'];
const sortOptions = ['nearest', 'recent', 'expiring', 'highest-rated'];
const availabilityWindows = ['available-now', 'today', 'this-week'];

export const FOOD_DIETARY_TYPES = dietaryTypes;
export const FOOD_CATEGORIES = categories;
export const FOOD_STATUSES = statuses;
export const QUANTITY_BANDS = quantityBands;
export const SORT_OPTIONS = sortOptions;
export const AVAILABILITY_WINDOWS = availabilityWindows;

export const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const parseCoordinates = (input = {}) => {
  const lat = Number(input.lat);
  const lng = Number(input.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    lat,
    lng,
    coordinates: {
      type: 'Point',
      coordinates: [lng, lat],
    },
  };
};

export const calculateDistanceKm = (origin, destination) => {
  if (!origin || !destination) {
    return null;
  }

  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(destination.lat - origin.lat);
  const dLng = toRadians(destination.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(destination.lat);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return Number((earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
};

export const getQuantityBand = (quantityValue = 0) => {
  if (quantityValue <= 5) return '1-5';
  if (quantityValue <= 15) return '6-15';
  if (quantityValue <= 50) return '16-50';
  return '50+';
};

export const getAvailabilityWindow = (expiresAt) => {
  const now = new Date();
  const expiry = new Date(expiresAt);
  const diffMs = expiry.getTime() - now.getTime();

  if (diffMs <= 2 * 60 * 60 * 1000) {
    return 'available-now';
  }

  if (diffMs <= 24 * 60 * 60 * 1000) {
    return 'today';
  }

  return 'this-week';
};

export const sanitizeSearchFilters = (filters = {}) => ({
  category: filters.category || '',
  dietaryType: filters.dietaryType || '',
  quantityBand: filters.quantityBand || '',
  availabilityWindow: filters.availabilityWindow || '',
  search: filters.search || '',
});

export const matchesSavedSearch = (savedSearches = [], foodPost) => {
  if (!savedSearches.length) {
    return true;
  }

  const searchable = `${foodPost.title} ${foodPost.description} ${foodPost.location?.address || ''} ${
    foodPost.location?.city || ''
  }`.toLowerCase();

  return savedSearches.some((item) => {
    if (!item?.isActive) {
      return false;
    }

    const filters = sanitizeSearchFilters(item.filters);

    if (filters.category && filters.category !== foodPost.category) return false;
    if (filters.dietaryType && filters.dietaryType !== foodPost.dietaryType) return false;
    if (filters.quantityBand && filters.quantityBand !== foodPost.quantityBand) return false;
    if (filters.availabilityWindow && filters.availabilityWindow !== foodPost.availabilityWindow) return false;
    if (filters.search && !searchable.includes(String(filters.search).toLowerCase())) return false;

    return true;
  });
};
