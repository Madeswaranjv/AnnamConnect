const FOOD_IMAGE_FALLBACK_URL = '/images/food-fallback.svg';

const PROVIDER_TIMEOUT_MS = 5000;

const LOCAL_IMAGE_MATCHERS = [
  {
    keywords: ['mutton briyani', 'mutton biryani', 'briyani', 'biryani'],
    url: '/images/mutton-biryani.svg',
    alt: 'Mutton biryani served hot in a bowl',
  },
  {
    keywords: ['idli', 'idly'],
    url: '/images/idli.svg',
    alt: 'Soft idli served with chutney',
  },
  {
    keywords: ['grocery kit', 'grocery kits', 'ration kit', 'essentials kit'],
    url: '/images/grocery-kits.svg',
    alt: 'Packed grocery rescue kit with staples',
  },
  {
    keywords: ['sambar rice', 'sambhar rice'],
    url: '/images/sambar-rice.svg',
    alt: 'Sambar rice packed for donation',
  },
  {
    keywords: ['veg meals', 'vegetarian meals', 'veg meal', 'meals'],
    url: '/images/veg-meals.svg',
    alt: 'South Indian vegetarian meal on a plate',
  },
];

const CATEGORY_FALLBACKS = {
  cooked: {
    url: '/images/veg-meals.svg',
    alt: 'Cooked meal donation ready for pickup',
  },
  raw: {
    url: '/images/grocery-kits.svg',
    alt: 'Raw ingredients packed for rescue',
  },
  packaged: {
    url: '/images/grocery-kits.svg',
    alt: 'Packaged food donation ready for distribution',
  },
  bakery: {
    url: '/images/veg-meals.svg',
    alt: 'Fresh bakery items ready for collection',
  },
  beverages: {
    url: '/images/sambar-rice.svg',
    alt: 'Rescue-ready beverage and meal support',
  },
  other: {
    url: FOOD_IMAGE_FALLBACK_URL,
    alt: 'Food donation ready for community pickup',
  },
};

const normalizeSearchTerm = (value = '') =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const buildImagePayload = ({
  url,
  alt,
  source,
  publicId = '',
  width = 0,
  height = 0,
  format = '',
}) => ({
  url,
  alt,
  source,
  publicId,
  width,
  height,
  format,
});

const toFormat = (url = '') => {
  const extension = url.split('?')[0]?.split('.').pop();
  return extension ? extension.toLowerCase() : '';
};

const localImageMatch = (title = '', category = 'other') => {
  const normalizedTitle = normalizeSearchTerm(title);
  const matchedEntry = LOCAL_IMAGE_MATCHERS.find((entry) =>
    entry.keywords.some((keyword) => normalizedTitle.includes(keyword)),
  );

  if (matchedEntry) {
    return buildImagePayload({
      url: matchedEntry.url,
      alt: matchedEntry.alt,
      source: 'local-map',
      format: toFormat(matchedEntry.url),
    });
  }

  const fallback = CATEGORY_FALLBACKS[category] || CATEGORY_FALLBACKS.other;
  return buildImagePayload({
    url: fallback.url,
    alt: fallback.alt,
    source: 'local-map',
    format: toFormat(fallback.url),
  });
};

const isUsableUrl = (value) => typeof value === 'string' && /^(https?:\/\/|\/)/i.test(value.trim());

const buildSearchQuery = (title = '', category = 'other') => {
  const normalizedTitle = normalizeSearchTerm(title);
  if (normalizedTitle) {
    return `${normalizedTitle} food india`;
  }

  const normalizedCategory = normalizeSearchTerm(category);
  return normalizedCategory ? `${normalizedCategory} food india` : 'food donation meal india';
};

const safeFetchJson = async (url, options = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    return response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

const fetchFromPexels = async (query) => {
  if (!process.env.PEXELS_API_KEY) {
    return null;
  }

  const data = await safeFetchJson(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
    {
      headers: {
        Authorization: process.env.PEXELS_API_KEY,
      },
    },
  );
  const photo = data?.photos?.[0];

  if (!photo?.src) {
    return null;
  }

  return buildImagePayload({
    url: photo.src.large2x || photo.src.landscape || photo.src.large || photo.src.original,
    alt: photo.alt || query,
    source: 'pexels',
    publicId: String(photo.id || ''),
    width: Number(photo.width) || 0,
    height: Number(photo.height) || 0,
    format: 'jpg',
  });
};

const fetchFromPixabay = async (query) => {
  if (!process.env.PIXABAY_API_KEY) {
    return null;
  }

  const data = await safeFetchJson(
    `https://pixabay.com/api/?key=${encodeURIComponent(process.env.PIXABAY_API_KEY)}&q=${encodeURIComponent(query)}&image_type=photo&per_page=3&safesearch=true`,
  );
  const hit = data?.hits?.find((item) => item?.largeImageURL || item?.webformatURL);

  if (!hit) {
    return null;
  }

  return buildImagePayload({
    url: hit.largeImageURL || hit.webformatURL,
    alt: hit.tags || query,
    source: 'pixabay',
    publicId: String(hit.id || ''),
    width: Number(hit.imageWidth) || 0,
    height: Number(hit.imageHeight) || 0,
    format: 'jpg',
  });
};

const fetchFromUnsplash = async (query) => {
  if (!process.env.UNSPLASH_ACCESS_KEY) {
    return null;
  }

  const data = await safeFetchJson(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
    {
      headers: {
        Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`,
      },
    },
  );
  const photo = data?.results?.[0];

  if (!photo?.urls) {
    return null;
  }

  return buildImagePayload({
    url: photo.urls.regular || photo.urls.full || photo.urls.small,
    alt: photo.alt_description || query,
    source: 'unsplash',
    publicId: String(photo.id || ''),
    width: Number(photo.width) || 0,
    height: Number(photo.height) || 0,
    format: 'jpg',
  });
};

export const resolveFoodImage = async ({ title = '', category = 'other', preferredUrl = '' } = {}) => {
  if (isUsableUrl(preferredUrl)) {
    return buildImagePayload({
      url: preferredUrl.trim(),
      alt: title || 'Food donation image',
      source: preferredUrl.startsWith('/') ? 'local-map' : 'preview-cache',
      format: toFormat(preferredUrl),
    });
  }

  const query = buildSearchQuery(title, category);
  const providerImage =
    (await fetchFromPexels(query)) ||
    (await fetchFromPixabay(query)) ||
    (await fetchFromUnsplash(query));

  if (providerImage) {
    return providerImage;
  }

  return localImageMatch(title, category);
};

export { FOOD_IMAGE_FALLBACK_URL };
