import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import FoodPost from '../models/FoodPost.js';
import Volunteer from '../models/Volunteer.js';
import Contact from '../models/Contact.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import { getAvailabilityWindow, getQuantityBand } from '../utils/food.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const SEED_PASSWORD = 'Annam@123';
const SEED_SOURCE = 'annamconnect-mock-seed-v1';
const SHOULD_RESET = process.argv.includes('--reset');

const CITY_CONFIG = {
  Chennai: {
    center: [13.0827, 80.2707],
    areas: {
      'T Nagar': [13.0418, 80.2337],
      'Anna Nagar': [13.085, 80.2101],
      Velachery: [12.9791, 80.2209],
      Adyar: [13.0067, 80.2574],
      'Perungudi': [12.9608, 80.2411],
    },
  },
  Coimbatore: {
    center: [11.0168, 76.9558],
    areas: {
      Gandhipuram: [11.0183, 76.9674],
      'Saibaba Colony': [11.0326, 76.9446],
      'RS Puram': [11.0081, 76.9515],
      Peelamedu: [11.0298, 77.018],
      Singanallur: [10.9984, 77.0317],
    },
  },
  Madurai: {
    center: [9.9252, 78.1198],
    areas: {
      'Anna Nagar': [9.9397, 78.1355],
      'KK Nagar': [9.9194, 78.1367],
      Simmakkal: [9.9231, 78.1187],
      Mattuthavani: [9.9507, 78.1454],
      Tirupparankundram: [9.8839, 78.0714],
    },
  },
  Bengaluru: {
    center: [12.9716, 77.5946],
    areas: {
      Indiranagar: [12.9784, 77.6408],
      Koramangala: [12.9352, 77.6245],
      Whitefield: [12.9698, 77.7499],
      'Jayanagar': [12.925, 77.5938],
      'Malleshwaram': [13.0055, 77.5692],
    },
  },
  Hyderabad: {
    center: [17.385, 78.4867],
    areas: {
      'Banjara Hills': [17.4138, 78.4398],
      Gachibowli: [17.44, 78.3489],
      Kukatpally: [17.4948, 78.3996],
      Secunderabad: [17.4399, 78.4983],
      Himayatnagar: [17.4024, 78.4886],
    },
  },
  Mumbai: {
    center: [19.076, 72.8777],
    areas: {
      Andheri: [19.1136, 72.8697],
      Dadar: [19.0178, 72.8478],
      Powai: [19.1176, 72.906],
      Chembur: [19.0522, 72.9005],
      Bandra: [19.0596, 72.8295],
    },
  },
  Delhi: {
    center: [28.6139, 77.209],
    areas: {
      'Lajpat Nagar': [28.5677, 77.2431],
      Dwarka: [28.5921, 77.046],
      Rohini: [28.7495, 77.0565],
      Saket: [28.5245, 77.2066],
      'Karol Bagh': [28.6519, 77.1909],
    },
  },
};

const IMAGE_POOLS = {
  cooked: [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80',
  ],
  raw: [
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80',
  ],
  packaged: [
    'https://images.unsplash.com/photo-1584473457409-ceb0f69b6b8b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1579113800032-c38bd7635818?auto=format&fit=crop&w=1200&q=80',
  ],
  bakery: [
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=1200&q=80',
  ],
  beverages: [
    'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=1200&q=80',
  ],
  other: [
    'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=1200&q=80',
  ],
};

const CONTACT_TOPICS = [
  'Need food support for a shelter home',
  'Want to volunteer for weekend pickups',
  'NGO registration inquiry',
  'Can you support a late evening wedding surplus pickup?',
  'Looking for recurring grocery support',
];

const buildAddress = (area, city, landmark) => `${landmark}, ${area}, ${city}`;

const createPhoneNumber = (index) => `+91 9${String(810000000 + index).padStart(9, '0')}`;

const unique = (items) => [...new Set(items)];

const buildLocation = (city, area, landmark, pincode) => {
  const cityConfig = CITY_CONFIG[city];
  const [lat, lng] = cityConfig.areas[area] || cityConfig.center;

  return {
    city,
    area,
    landmark,
    pincode,
    lat,
    lng,
    address: buildAddress(area, city, landmark),
    coordinates: {
      type: 'Point',
      coordinates: [lng, lat],
    },
  };
};

const pickImages = (category, count = 1) =>
  (IMAGE_POOLS[category] || IMAGE_POOLS.other).slice(0, count).map((url) => ({
    url,
    publicId: '',
    width: 1200,
    height: 800,
    format: 'jpg',
  }));

const buildRoomId = (foodPostId, userA, userB) => {
  const ordered = [String(userA), String(userB)].sort();
  return `food:${foodPostId}:${ordered.join(':')}`;
};

const dateDaysAgo = (days = 0, hours = 0) => {
  const value = new Date();
  value.setDate(value.getDate() - days);
  value.setHours(10 + hours, 15, 0, 0);
  return value;
};

const dateDaysFromNow = (days = 0, hours = 0) => {
  const value = new Date();
  value.setDate(value.getDate() + days);
  value.setHours(9 + hours, 30, 0, 0);
  return value;
};

const dateHoursFromNow = (hours) => {
  const value = new Date();
  value.setHours(value.getHours() + hours);
  return value;
};

const createSavedSearches = (city, category) => [
  {
    name: `${city} ${category} alerts`,
    filters: {
      category,
      dietaryType: '',
      quantityBand: '',
      availabilityWindow: '',
      search: city,
    },
    isActive: true,
    createdAt: dateDaysAgo(14),
  },
];

const seedUsers = [
  {
    name: 'Priya Raman',
    email: 'admin@annamconnect.com',
    role: 'admin',
    city: 'Chennai',
    area: 'Anna Nagar',
    landmark: 'Community Relief Office',
    pincode: '600040',
    language: 'en',
    address: 'Operations lead for Tamil Nadu donor network',
    avatarUrl: 'https://i.pravatar.cc/300?img=47',
    savedRadiusKm: 20,
    badges: [
      { code: 'ops-lead', label: 'Operations Lead', description: 'Coordinates multi-city rescue operations.' },
    ],
    volunteerHours: 24,
    volunteerSessions: 8,
  },
  {
    name: 'Karthik Iyer',
    email: 'ops.admin@annamconnect.com',
    role: 'admin',
    city: 'Bengaluru',
    area: 'Indiranagar',
    landmark: 'Regional Dispatch Hub',
    pincode: '560038',
    language: 'en',
    address: 'Monitors partner NGOs and urgent rescue escalations',
    avatarUrl: 'https://i.pravatar.cc/300?img=12',
    savedRadiusKm: 25,
    badges: [
      { code: 'city-ops', label: 'City Ops', description: 'Maintains fast pickup coordination across zones.' },
    ],
    volunteerHours: 18,
    volunteerSessions: 6,
  },
  {
    name: 'Sana Ali',
    email: 'support.admin@annamconnect.com',
    role: 'admin',
    city: 'Hyderabad',
    area: 'Banjara Hills',
    landmark: 'Partner Support Desk',
    pincode: '500034',
    language: 'hi',
    address: 'Handles onboarding, volunteer shifts, and support requests',
    avatarUrl: 'https://i.pravatar.cc/300?img=32',
    savedRadiusKm: 20,
    badges: [
      { code: 'support-desk', label: 'Support Desk', description: 'Keeps donor and NGO support flowing smoothly.' },
    ],
    volunteerHours: 16,
    volunteerSessions: 5,
  },
  {
    name: 'Meenakshi Narayanan',
    email: 'donor1@gmail.com',
    role: 'donor',
    city: 'Chennai',
    area: 'T Nagar',
    landmark: 'Sri Lakshmi Wedding Hall',
    pincode: '600017',
    language: 'ta',
    address: 'Event caterer donating post-function surplus',
    avatarUrl: 'https://i.pravatar.cc/300?img=5',
    savedRadiusKm: 12,
  },
  {
    name: 'Arjun Menon',
    email: 'donor2@gmail.com',
    role: 'donor',
    city: 'Bengaluru',
    area: 'Koramangala',
    landmark: 'Green Spoon Kitchen',
    pincode: '560095',
    language: 'en',
    address: 'Cloud kitchen donating cooked meals and bakery packs',
    avatarUrl: 'https://i.pravatar.cc/300?img=15',
    savedRadiusKm: 15,
  },
  {
    name: 'Divya Krishnan',
    email: 'donor3@gmail.com',
    role: 'donor',
    city: 'Coimbatore',
    area: 'RS Puram',
    landmark: 'Fresh Basket Store',
    pincode: '641002',
    language: 'ta',
    address: 'Retail grocer supporting daily produce rescue',
    avatarUrl: 'https://i.pravatar.cc/300?img=29',
    savedRadiusKm: 10,
  },
  {
    name: 'Rahul Deshpande',
    email: 'donor4@gmail.com',
    role: 'donor',
    city: 'Mumbai',
    area: 'Powai',
    landmark: 'Lakeview Corporate Cafeteria',
    pincode: '400076',
    language: 'en',
    address: 'Corporate cafeteria manager donating packed lunches',
    avatarUrl: 'https://i.pravatar.cc/300?img=24',
    savedRadiusKm: 14,
  },
  {
    name: 'Farzana Begum',
    email: 'donor5@gmail.com',
    role: 'donor',
    city: 'Hyderabad',
    area: 'Gachibowli',
    landmark: 'City Feast Banquets',
    pincode: '500032',
    language: 'hi',
    address: 'Banquet coordinator sharing buffet leftovers safely',
    avatarUrl: 'https://i.pravatar.cc/300?img=36',
    savedRadiusKm: 18,
  },
  {
    name: 'Nikhil Sharma',
    email: 'donor6@gmail.com',
    role: 'donor',
    city: 'Delhi',
    area: 'Lajpat Nagar',
    landmark: 'North Community Kitchen',
    pincode: '110024',
    language: 'hi',
    address: 'Restaurant owner donating daily dinner surplus',
    avatarUrl: 'https://i.pravatar.cc/300?img=60',
    savedRadiusKm: 16,
  },
  {
    name: 'Lakshmi Subramani',
    email: 'donor7@gmail.com',
    role: 'donor',
    city: 'Madurai',
    area: 'Anna Nagar',
    landmark: 'Temple Annadhanam Counter',
    pincode: '625020',
    language: 'ta',
    address: 'Temple kitchen coordinator with recurring cooked meal donations',
    avatarUrl: 'https://i.pravatar.cc/300?img=23',
    savedRadiusKm: 10,
  },
  {
    name: 'Vinod Sethi',
    email: 'donor8@gmail.com',
    role: 'donor',
    city: 'Mumbai',
    area: 'Andheri',
    landmark: 'Bread & Batch Bakery',
    pincode: '400058',
    language: 'en',
    address: 'Bakery partner donating bread and snack packs',
    avatarUrl: 'https://i.pravatar.cc/300?img=18',
    savedRadiusKm: 12,
  },
  {
    name: 'Ananya Rao',
    email: 'donor9@gmail.com',
    role: 'donor',
    city: 'Bengaluru',
    area: 'Whitefield',
    landmark: 'Metro Tech Park Cafeteria',
    pincode: '560066',
    language: 'en',
    address: 'Office cafeteria admin sharing surplus lunch trays',
    avatarUrl: 'https://i.pravatar.cc/300?img=41',
    savedRadiusKm: 15,
  },
  {
    name: 'Suresh Babu',
    email: 'donor10@gmail.com',
    role: 'donor',
    city: 'Chennai',
    area: 'Velachery',
    landmark: 'Family Mart Superstore',
    pincode: '600042',
    language: 'ta',
    address: 'Retail manager donating grocery kits and milk packets',
    avatarUrl: 'https://i.pravatar.cc/300?img=56',
    savedRadiusKm: 10,
  },
  {
    name: 'Ayesha Khan',
    email: 'donor11@gmail.com',
    role: 'donor',
    city: 'Hyderabad',
    area: 'Secunderabad',
    landmark: 'Station Food Court',
    pincode: '500003',
    language: 'hi',
    address: 'Food court manager coordinating same-day handoffs',
    avatarUrl: 'https://i.pravatar.cc/300?img=64',
    savedRadiusKm: 12,
  },
  {
    name: 'Ganesh Prabhu',
    email: 'donor12@gmail.com',
    role: 'donor',
    city: 'Coimbatore',
    area: 'Peelamedu',
    landmark: 'Airport Catering Unit',
    pincode: '641014',
    language: 'en',
    address: 'Catering unit with packaged meal donations',
    avatarUrl: 'https://i.pravatar.cc/300?img=14',
    savedRadiusKm: 14,
  },
  {
    name: 'Shakti Trust',
    email: 'ngohelp@trust.org',
    role: 'recipient',
    city: 'Chennai',
    area: 'Adyar',
    landmark: 'Shakti Trust Shelter',
    pincode: '600020',
    language: 'ta',
    address: 'Women and children shelter serving evening meals',
    avatarUrl: 'https://i.pravatar.cc/300?img=68',
    savedRadiusKm: 15,
    savedSearches: createSavedSearches('Chennai', 'cooked'),
  },
  {
    name: 'Udhavi Foundation',
    email: 'udhavifoundation@ngo.org',
    role: 'recipient',
    city: 'Coimbatore',
    area: 'Saibaba Colony',
    landmark: 'Udhavi Community Hall',
    pincode: '641011',
    language: 'ta',
    address: 'Community kitchen supporting senior citizens',
    avatarUrl: 'https://i.pravatar.cc/300?img=73',
    savedRadiusKm: 12,
    savedSearches: createSavedSearches('Coimbatore', 'raw'),
  },
  {
    name: 'Hope Mission Madurai',
    email: 'hopemission@ngo.org',
    role: 'recipient',
    city: 'Madurai',
    area: 'Mattuthavani',
    landmark: 'Hope Mission Relief Center',
    pincode: '625107',
    language: 'ta',
    address: 'Rescue center supporting migrant workers and students',
    avatarUrl: 'https://i.pravatar.cc/300?img=62',
    savedRadiusKm: 12,
    savedSearches: createSavedSearches('Madurai', 'packaged'),
  },
  {
    name: 'Seva Cares Bengaluru',
    email: 'sevacares@ngo.org',
    role: 'recipient',
    city: 'Bengaluru',
    area: 'Jayanagar',
    landmark: 'Seva Cares Office',
    pincode: '560041',
    language: 'en',
    address: 'Urban food support NGO coordinating family meal distribution',
    avatarUrl: 'https://i.pravatar.cc/300?img=52',
    savedRadiusKm: 18,
    savedSearches: createSavedSearches('Bengaluru', 'cooked'),
  },
  {
    name: 'Share Plate Hyderabad',
    email: 'shareplate@ngo.org',
    role: 'recipient',
    city: 'Hyderabad',
    area: 'Kukatpally',
    landmark: 'Share Plate Distribution Point',
    pincode: '500072',
    language: 'hi',
    address: 'Food redistribution unit serving labour colonies',
    avatarUrl: 'https://i.pravatar.cc/300?img=34',
    savedRadiusKm: 18,
    savedSearches: createSavedSearches('Hyderabad', 'packaged'),
  },
  {
    name: 'MealBridge Mumbai',
    email: 'mealbridge@ngo.org',
    role: 'recipient',
    city: 'Mumbai',
    area: 'Chembur',
    landmark: 'MealBridge Partner Desk',
    pincode: '400071',
    language: 'en',
    address: 'NGO supporting urban feeding programs and shelters',
    avatarUrl: 'https://i.pravatar.cc/300?img=71',
    savedRadiusKm: 16,
    savedSearches: createSavedSearches('Mumbai', 'bakery'),
  },
  {
    name: 'Sahay Delhi Collective',
    email: 'sahay@ngo.org',
    role: 'recipient',
    city: 'Delhi',
    area: 'Dwarka',
    landmark: 'Sahay Community Center',
    pincode: '110075',
    language: 'hi',
    address: 'Community group managing shelter meal pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=27',
    savedRadiusKm: 15,
    savedSearches: createSavedSearches('Delhi', 'cooked'),
  },
  {
    name: 'Anbu Illam Care',
    email: 'anbuillam@ngo.org',
    role: 'recipient',
    city: 'Chennai',
    area: 'Perungudi',
    landmark: 'Anbu Illam Care Home',
    pincode: '600096',
    language: 'ta',
    address: 'Care home with recurring demand for breakfast and grocery packs',
    avatarUrl: 'https://i.pravatar.cc/300?img=42',
    savedRadiusKm: 12,
    savedSearches: createSavedSearches('Chennai', 'beverages'),
  },
  {
    name: 'Nesam Service Society',
    email: 'nesamservice@ngo.org',
    role: 'recipient',
    city: 'Madurai',
    area: 'Simmakkal',
    landmark: 'Nesam Outreach Hub',
    pincode: '625001',
    language: 'ta',
    address: 'Grassroots team supporting roadside elderly communities',
    avatarUrl: 'https://i.pravatar.cc/300?img=39',
    savedRadiusKm: 10,
    savedSearches: createSavedSearches('Madurai', 'cooked'),
  },
  {
    name: 'CareChain Foundation',
    email: 'carechain@ngo.org',
    role: 'recipient',
    city: 'Bengaluru',
    area: 'Malleshwaram',
    landmark: 'CareChain Logistics Desk',
    pincode: '560003',
    language: 'en',
    address: 'Distribution partner for hostels and shelters',
    avatarUrl: 'https://i.pravatar.cc/300?img=53',
    savedRadiusKm: 18,
    savedSearches: createSavedSearches('Bengaluru', 'raw'),
  },
  {
    name: 'Rohit Balaji',
    email: 'normaluser1@gmail.com',
    role: 'recipient',
    city: 'Chennai',
    area: 'Anna Nagar',
    landmark: 'A Block Apartments',
    pincode: '600040',
    language: 'en',
    address: 'Resident user following nearby rescue updates',
    avatarUrl: 'https://i.pravatar.cc/300?img=45',
    savedRadiusKm: 8,
    savedSearches: createSavedSearches('Chennai', 'cooked'),
  },
  {
    name: 'Deepa Mohan',
    email: 'normaluser2@gmail.com',
    role: 'recipient',
    city: 'Coimbatore',
    area: 'Gandhipuram',
    landmark: 'Railway Colony',
    pincode: '641012',
    language: 'ta',
    address: 'Resident user tracking grocery kits and packaged food',
    avatarUrl: 'https://i.pravatar.cc/300?img=31',
    savedRadiusKm: 8,
    savedSearches: createSavedSearches('Coimbatore', 'packaged'),
  },
  {
    name: 'Faizal Ahmed',
    email: 'normaluser3@gmail.com',
    role: 'recipient',
    city: 'Hyderabad',
    area: 'Himayatnagar',
    landmark: 'City View Apartments',
    pincode: '500029',
    language: 'hi',
    address: 'Resident user seeking short-notice cooked meals',
    avatarUrl: 'https://i.pravatar.cc/300?img=57',
    savedRadiusKm: 10,
    savedSearches: createSavedSearches('Hyderabad', 'cooked'),
  },
  {
    name: 'Mitali Verma',
    email: 'normaluser4@gmail.com',
    role: 'recipient',
    city: 'Mumbai',
    area: 'Bandra',
    landmark: 'Westside Residency',
    pincode: '400050',
    language: 'en',
    address: 'Resident user interested in bakery and beverage support',
    avatarUrl: 'https://i.pravatar.cc/300?img=58',
    savedRadiusKm: 9,
    savedSearches: createSavedSearches('Mumbai', 'bakery'),
  },
  {
    name: 'Pankaj Arora',
    email: 'normaluser5@gmail.com',
    role: 'recipient',
    city: 'Delhi',
    area: 'Saket',
    landmark: 'Green Park Extension',
    pincode: '110017',
    language: 'hi',
    address: 'Resident user tracking family-sized meal support',
    avatarUrl: 'https://i.pravatar.cc/300?img=61',
    savedRadiusKm: 10,
    savedSearches: createSavedSearches('Delhi', 'cooked'),
  },
  {
    name: 'Harish Kumar',
    email: 'volunteer1@gmail.com',
    role: 'volunteer',
    city: 'Chennai',
    area: 'T Nagar',
    landmark: 'South Zone Pickup Point',
    pincode: '600017',
    language: 'ta',
    address: 'Volunteer available for quick city pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=8',
    savedRadiusKm: 15,
    volunteerHours: 32,
    volunteerSessions: 14,
  },
  {
    name: 'Keerthana S',
    email: 'volunteer2@gmail.com',
    role: 'volunteer',
    city: 'Chennai',
    area: 'Adyar',
    landmark: 'Riverfront Pickup Point',
    pincode: '600020',
    language: 'ta',
    address: 'Volunteer covering south Chennai routes',
    avatarUrl: 'https://i.pravatar.cc/300?img=9',
    savedRadiusKm: 15,
    volunteerHours: 28,
    volunteerSessions: 11,
  },
  {
    name: 'Manoj Prakash',
    email: 'volunteer3@gmail.com',
    role: 'volunteer',
    city: 'Coimbatore',
    area: 'Peelamedu',
    landmark: 'Airport Road Pickup Point',
    pincode: '641014',
    language: 'en',
    address: 'Volunteer supporting airport and east-side pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=10',
    savedRadiusKm: 14,
    volunteerHours: 24,
    volunteerSessions: 10,
  },
  {
    name: 'Janani Ravi',
    email: 'volunteer4@gmail.com',
    role: 'volunteer',
    city: 'Coimbatore',
    area: 'RSPuram',
    landmark: 'Town Hall Pickup Point',
    pincode: '641002',
    language: 'ta',
    address: 'Volunteer coordinating bakery and grocery pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=11',
    savedRadiusKm: 12,
    volunteerHours: 21,
    volunteerSessions: 9,
  },
  {
    name: 'Saravanan P',
    email: 'volunteer5@gmail.com',
    role: 'volunteer',
    city: 'Madurai',
    area: 'Anna Nagar',
    landmark: 'Temple Route Pickup Point',
    pincode: '625020',
    language: 'ta',
    address: 'Volunteer handling meal pickups near temple kitchens',
    avatarUrl: 'https://i.pravatar.cc/300?img=13',
    savedRadiusKm: 12,
    volunteerHours: 26,
    volunteerSessions: 10,
  },
  {
    name: 'Nivedita R',
    email: 'volunteer6@gmail.com',
    role: 'volunteer',
    city: 'Madurai',
    area: 'Mattuthavani',
    landmark: 'Bus Stand Relief Desk',
    pincode: '625107',
    language: 'ta',
    address: 'Volunteer active on evening delivery routes',
    avatarUrl: 'https://i.pravatar.cc/300?img=16',
    savedRadiusKm: 12,
    volunteerHours: 19,
    volunteerSessions: 8,
  },
  {
    name: 'Raghav Nair',
    email: 'volunteer7@gmail.com',
    role: 'volunteer',
    city: 'Bengaluru',
    area: 'Indiranagar',
    landmark: 'East Hub Pickup Point',
    pincode: '560038',
    language: 'en',
    address: 'Volunteer covering central Bengaluru pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=19',
    savedRadiusKm: 18,
    volunteerHours: 34,
    volunteerSessions: 13,
  },
  {
    name: 'Shreya Kulkarni',
    email: 'volunteer8@gmail.com',
    role: 'volunteer',
    city: 'Bengaluru',
    area: 'Koramangala',
    landmark: 'Startup Block Pickup Point',
    pincode: '560095',
    language: 'en',
    address: 'Volunteer on weekday lunch rescue routes',
    avatarUrl: 'https://i.pravatar.cc/300?img=20',
    savedRadiusKm: 18,
    volunteerHours: 27,
    volunteerSessions: 10,
  },
  {
    name: 'Vivek Joshi',
    email: 'volunteer9@gmail.com',
    role: 'volunteer',
    city: 'Bengaluru',
    area: 'Whitefield',
    landmark: 'IT Corridor Pickup Point',
    pincode: '560066',
    language: 'en',
    address: 'Volunteer supporting tech-park cafeteria collections',
    avatarUrl: 'https://i.pravatar.cc/300?img=21',
    savedRadiusKm: 18,
    volunteerHours: 22,
    volunteerSessions: 9,
  },
  {
    name: 'Madhavi Reddy',
    email: 'volunteer10@gmail.com',
    role: 'volunteer',
    city: 'Hyderabad',
    area: 'Banjara Hills',
    landmark: 'Central Pickup Circle',
    pincode: '500034',
    language: 'hi',
    address: 'Volunteer supporting premium donor pickups and shelter drops',
    avatarUrl: 'https://i.pravatar.cc/300?img=22',
    savedRadiusKm: 18,
    volunteerHours: 31,
    volunteerSessions: 12,
  },
  {
    name: 'Aditya Varma',
    email: 'volunteer11@gmail.com',
    role: 'volunteer',
    city: 'Hyderabad',
    area: 'Gachibowli',
    landmark: 'Tech Hub Pickup Point',
    pincode: '500032',
    language: 'en',
    address: 'Volunteer coordinating office-campus food rescue',
    avatarUrl: 'https://i.pravatar.cc/300?img=25',
    savedRadiusKm: 16,
    volunteerHours: 29,
    volunteerSessions: 11,
  },
  {
    name: 'Razia Sultana',
    email: 'volunteer12@gmail.com',
    role: 'volunteer',
    city: 'Hyderabad',
    area: 'Secunderabad',
    landmark: 'Station Circle Pickup Point',
    pincode: '500003',
    language: 'hi',
    address: 'Volunteer active on evening station-area routes',
    avatarUrl: 'https://i.pravatar.cc/300?img=26',
    savedRadiusKm: 16,
    volunteerHours: 20,
    volunteerSessions: 8,
  },
  {
    name: 'Neha Shah',
    email: 'volunteer13@gmail.com',
    role: 'volunteer',
    city: 'Mumbai',
    area: 'Andheri',
    landmark: 'West Zone Pickup Point',
    pincode: '400058',
    language: 'en',
    address: 'Volunteer handling bakery and cafe pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=28',
    savedRadiusKm: 14,
    volunteerHours: 30,
    volunteerSessions: 12,
  },
  {
    name: 'Omkar Patil',
    email: 'volunteer14@gmail.com',
    role: 'volunteer',
    city: 'Mumbai',
    area: 'Powai',
    landmark: 'Powai Lake Pickup Point',
    pincode: '400076',
    language: 'en',
    address: 'Volunteer supporting corporate cafeteria pickups',
    avatarUrl: 'https://i.pravatar.cc/300?img=30',
    savedRadiusKm: 14,
    volunteerHours: 25,
    volunteerSessions: 9,
  },
  {
    name: 'Ritu Malhotra',
    email: 'volunteer15@gmail.com',
    role: 'volunteer',
    city: 'Mumbai',
    area: 'Chembur',
    landmark: 'East Line Pickup Point',
    pincode: '400071',
    language: 'hi',
    address: 'Volunteer covering shelter deliveries across central Mumbai',
    avatarUrl: 'https://i.pravatar.cc/300?img=33',
    savedRadiusKm: 13,
    volunteerHours: 18,
    volunteerSessions: 7,
  },
  {
    name: 'Pranay Khanna',
    email: 'volunteer16@gmail.com',
    role: 'volunteer',
    city: 'Delhi',
    area: 'Lajpat Nagar',
    landmark: 'South Delhi Pickup Point',
    pincode: '110024',
    language: 'hi',
    address: 'Volunteer assigned to donor support and meal transfers',
    avatarUrl: 'https://i.pravatar.cc/300?img=35',
    savedRadiusKm: 15,
    volunteerHours: 28,
    volunteerSessions: 10,
  },
  {
    name: 'Ishita Mehra',
    email: 'volunteer17@gmail.com',
    role: 'volunteer',
    city: 'Delhi',
    area: 'Dwarka',
    landmark: 'Dwarka Relief Circle',
    pincode: '110075',
    language: 'en',
    address: 'Volunteer helping weekend community food runs',
    avatarUrl: 'https://i.pravatar.cc/300?img=37',
    savedRadiusKm: 15,
    volunteerHours: 17,
    volunteerSessions: 7,
  },
  {
    name: 'Yash Bansal',
    email: 'volunteer18@gmail.com',
    role: 'volunteer',
    city: 'Delhi',
    area: 'Rohini',
    landmark: 'North Route Pickup Point',
    pincode: '110085',
    language: 'hi',
    address: 'Volunteer covering north zone pickup clusters',
    avatarUrl: 'https://i.pravatar.cc/300?img=38',
    savedRadiusKm: 15,
    volunteerHours: 23,
    volunteerSessions: 8,
  },
];

const volunteerProfiles = [
  ['volunteer1@gmail.com', 'weekdays', 'Morning pickup - T Nagar to Adyar', ['bike rider', 'pickup coordination', 'food safety']],
  ['volunteer2@gmail.com', 'both', 'Evening pickup - Adyar shelter route', ['cycle support', 'packing', 'family handoff']],
  ['volunteer3@gmail.com', 'weekdays', 'Airport route - Peelamedu logistics', ['car driver', 'cold-chain handling', 'inventory support']],
  ['volunteer4@gmail.com', 'weekends', 'RS Puram bakery route', ['bike rider', 'bakery handling', 'coordination']],
  ['volunteer5@gmail.com', 'both', 'Temple corridor meal pickup', ['auto support', 'bulk meal handling', 'community outreach']],
  ['volunteer6@gmail.com', 'flexible', 'Mattuthavani evening dispatch', ['cycle support', 'packing', 'recipient coordination']],
  ['volunteer7@gmail.com', 'weekdays', 'Indiranagar office meal route', ['bike rider', 'quick response', 'route planning']],
  ['volunteer8@gmail.com', 'both', 'Koramangala cafe pickup', ['scooter support', 'donor communication', 'packing']],
  ['volunteer9@gmail.com', 'weekdays', 'Whitefield campus collection', ['car driver', 'large box handling', 'timely delivery']],
  ['volunteer10@gmail.com', 'both', 'Central Hyderabad banquet route', ['auto support', 'food safety', 'team coordination']],
  ['volunteer11@gmail.com', 'weekdays', 'Gachibowli tech park route', ['bike rider', 'office coordination', 'pickup tracking']],
  ['volunteer12@gmail.com', 'weekends', 'Secunderabad station support', ['cycle support', 'distribution support', 'checklist follow-up']],
  ['volunteer13@gmail.com', 'both', 'Andheri bakery rescue route', ['bike rider', 'bakery packing', 'fast delivery']],
  ['volunteer14@gmail.com', 'weekdays', 'Powai cafeteria support', ['car driver', 'corporate liaison', 'crate handling']],
  ['volunteer15@gmail.com', 'flexible', 'Chembur shelter loop', ['auto support', 'family support', 'handoff confirmation']],
  ['volunteer16@gmail.com', 'weekdays', 'South Delhi lunch route', ['bike rider', 'meal box handling', 'route planning']],
  ['volunteer17@gmail.com', 'weekends', 'Dwarka community pickup', ['cycle support', 'community outreach', 'packing']],
  ['volunteer18@gmail.com', 'both', 'North Delhi grocery support', ['car driver', 'grocery kit handling', 'zone coverage']],
];

const foodSeeds = [
  ['80 Veg Meals', 'Fresh lunch boxes from a wedding reception, packed in insulated trays and ready for immediate pickup.', 80, 'cooked', 'vegetarian', 'flexible', 'donor1@gmail.com', 'Chennai', 'T Nagar', 'Sri Lakshmi Wedding Hall', '600017', 'claimed', 'ngohelp@trust.org', 1, 0, 0],
  ['25 Rice Packets', 'Well-packed lemon rice packets from a corporate lunch service.', 25, 'packaged', 'vegetarian', 'pickup-only', 'donor2@gmail.com', 'Bengaluru', 'Koramangala', 'Green Spoon Kitchen', '560095', 'available', null, 0, 0, 1],
  ['Bakery Bread Packs', 'Assorted unsold bread loaves and buns collected before closing time.', 18, 'bakery', 'vegetarian', 'delivery-available', 'donor8@gmail.com', 'Mumbai', 'Andheri', 'Bread & Batch Bakery', '400058', 'available', null, 0, 0, 2],
  ['Fruits Crates', 'Bananas, oranges, and guavas in clean crates suitable for same-day distribution.', 22, 'raw', 'vegan', 'pickup-only', 'donor3@gmail.com', 'Coimbatore', 'RS Puram', 'Fresh Basket Store', '641002', 'claimed', 'udhavifoundation@ngo.org', 1, 0, 3],
  ['Wedding Leftover Meals', 'Rice, kurma, chapati, and sweet portions packed after quality checks.', 120, 'cooked', 'vegetarian', 'flexible', 'donor5@gmail.com', 'Hyderabad', 'Gachibowli', 'City Feast Banquets', '500032', 'claimed', 'shareplate@ngo.org', 1, 0, 4],
  ['Grocery Kits', 'Family kits with dal, rice, oil, and spices prepared for distribution.', 15, 'packaged', 'vegetarian', 'delivery-available', 'donor10@gmail.com', 'Chennai', 'Velachery', 'Family Mart Superstore', '600042', 'available', null, 2, 0, 5],
  ['Milk Packets', 'Chilled milk packets from morning inventory, good for hostel breakfast service.', 40, 'beverages', 'vegetarian', 'pickup-only', 'donor10@gmail.com', 'Chennai', 'Velachery', 'Family Mart Superstore', '600042', 'available', null, 0, 0, 6],
  ['Idli / Dosa Batter', 'Fresh batter tubs from retail stock with next-day expiry.', 12, 'raw', 'vegetarian', 'pickup-only', 'donor3@gmail.com', 'Coimbatore', 'Gandhipuram', 'Fresh Basket Store', '641012', 'available', null, 1, 0, 7],
  ['48 Mixed Meal Boxes', 'Packed office lunch meals with rice, sabzi, and curd cups.', 48, 'cooked', 'vegetarian', 'delivery-available', 'donor9@gmail.com', 'Bengaluru', 'Whitefield', 'Metro Tech Park Cafeteria', '560066', 'claimed', 'carechain@ngo.org', 1, 0, 8],
  ['30 Egg Fried Rice Packs', 'Freshly packed non-veg meal packs from late lunch service.', 30, 'cooked', 'non-vegetarian', 'pickup-only', 'donor11@gmail.com', 'Hyderabad', 'Secunderabad', 'Station Food Court', '500003', 'available', null, 0, 0, 9],
  ['65 Chapati Meal Kits', 'Chapati, dal, and vegetable curry packed in portion trays.', 65, 'cooked', 'vegetarian', 'flexible', 'donor6@gmail.com', 'Delhi', 'Lajpat Nagar', 'North Community Kitchen', '110024', 'claimed', 'sahay@ngo.org', 1, 0, 10],
  ['12 Gluten-Free Snack Boxes', 'Corporate meeting snacks labeled and separated for dietary needs.', 12, 'packaged', 'gluten-free', 'pickup-only', 'donor4@gmail.com', 'Mumbai', 'Powai', 'Lakeview Corporate Cafeteria', '400076', 'available', null, 0, 0, 11],
  ['90 Sambar Rice Portions', 'Temple kitchen donation packed in food-grade containers.', 90, 'cooked', 'vegetarian', 'flexible', 'donor7@gmail.com', 'Madurai', 'Anna Nagar', 'Temple Annadhanam Counter', '625020', 'claimed', 'nesamservice@ngo.org', 1, 0, 12],
  ['20 Fruit Juice Bottles', 'Sealed juice bottles from event catering surplus, stored chilled.', 20, 'beverages', 'vegan', 'pickup-only', 'donor5@gmail.com', 'Hyderabad', 'Banjara Hills', 'City Feast Banquets', '500034', 'available', null, 0, 0, 13],
  ['35 Sandwich Trays', 'Vegetarian sandwich trays from an office training event.', 35, 'bakery', 'vegetarian', 'delivery-available', 'donor4@gmail.com', 'Mumbai', 'Powai', 'Lakeview Corporate Cafeteria', '400076', 'claimed', 'mealbridge@ngo.org', 1, 0, 14],
  ['18 Jain Meal Packs', 'No onion, no garlic meal packs from a family function.', 18, 'cooked', 'jain', 'pickup-only', 'donor1@gmail.com', 'Chennai', 'Anna Nagar', 'Community Relief Office', '600040', 'available', null, 0, 0, 15],
  ['25 Vegetable Biryani Boxes', 'Fresh biryani boxes from lunch service with raita packed separately.', 25, 'cooked', 'vegetarian', 'pickup-only', 'donor2@gmail.com', 'Bengaluru', 'Indiranagar', 'East Hub Pickup Point', '560038', 'available', null, 0, 0, 16],
  ['14 Grocery Starter Kits', 'Compact dry ration kits for newly referred families.', 14, 'packaged', 'vegetarian', 'delivery-available', 'donor12@gmail.com', 'Coimbatore', 'Peelamedu', 'Airport Catering Unit', '641014', 'claimed', 'udhavifoundation@ngo.org', 1, 0, 17],
  ['60 Dinner Plates', 'Dinner surplus from community event, packed and labelled by preparation time.', 60, 'cooked', 'vegetarian', 'flexible', 'donor6@gmail.com', 'Delhi', 'Dwarka', 'Sahay Community Center', '110075', 'claimed', 'normaluser5@gmail.com', 1, 0, 18],
  ['22 Bread And Bun Crates', 'Fresh breads, pav buns, and rolls suitable for next-morning breakfast support.', 22, 'bakery', 'vegetarian', 'pickup-only', 'donor8@gmail.com', 'Mumbai', 'Chembur', 'MealBridge Partner Desk', '400071', 'available', null, 0, 0, 19],
  ['32 Vegetable Curry Meals', 'Rice and curry portions from hostel dining service.', 32, 'cooked', 'vegetarian', 'pickup-only', 'donor7@gmail.com', 'Madurai', 'Mattuthavani', 'Hope Mission Relief Center', '625107', 'claimed', 'hopemission@ngo.org', 1, 0, 20],
  ['16 Beverage Crates', 'Packaged buttermilk and water bottles for community distribution.', 16, 'beverages', 'vegetarian', 'delivery-available', 'donor11@gmail.com', 'Hyderabad', 'Secunderabad', 'Station Food Court', '500003', 'available', null, 0, 0, 21],
  ['50 Mixed Veg Meals', 'Surplus conference lunch boxes with rice, paneer gravy, and salad.', 50, 'cooked', 'vegetarian', 'delivery-available', 'donor9@gmail.com', 'Bengaluru', 'Whitefield', 'Metro Tech Park Cafeteria', '560066', 'claimed', 'sevacares@ngo.org', 1, 0, 22],
  ['28 Banana Cake Slices', 'Pre-packed cake portions from bakery display rotation.', 28, 'bakery', 'vegetarian', 'pickup-only', 'donor8@gmail.com', 'Mumbai', 'Bandra', 'Westside Residency', '400050', 'available', null, 0, 0, 23],
  ['40 Milk Bread Packs', 'Sealed bread packets and milk bread loaves ready for breakfast distribution.', 40, 'bakery', 'vegetarian', 'pickup-only', 'donor12@gmail.com', 'Coimbatore', 'Saibaba Colony', 'Udhavi Community Hall', '641011', 'available', null, 0, 0, 24],
  ['70 Hostel Lunch Packs', 'Prepared by a corporate cafeteria and packed in individual trays.', 70, 'cooked', 'vegetarian', 'delivery-available', 'donor4@gmail.com', 'Mumbai', 'Powai', 'Lakeview Corporate Cafeteria', '400076', 'claimed', 'mealbridge@ngo.org', 1, 0, 25],
  ['24 Vegetable Crates', 'Tomato, onion, potato, and greens sorted into labeled crates.', 24, 'raw', 'vegan', 'pickup-only', 'donor3@gmail.com', 'Coimbatore', 'Singanallur', 'Fresh Basket Store', '641005', 'available', null, 0, 0, 26],
  ['55 Breakfast Idli Packs', 'Fresh morning idli packs with chutney separated into sealed cups.', 55, 'cooked', 'vegetarian', 'flexible', 'donor10@gmail.com', 'Chennai', 'Perungudi', 'Anbu Illam Care Home', '600096', 'claimed', 'anbuillam@ngo.org', 1, 0, 27],
  ['18 Paneer Wrap Boxes', 'Wrap boxes from a startup event with clear veg labeling.', 18, 'packaged', 'vegetarian', 'pickup-only', 'donor2@gmail.com', 'Bengaluru', 'Koramangala', 'Green Spoon Kitchen', '560095', 'available', null, 0, 0, 28],
  ['26 Fresh Fruit Cups', 'Cut fruit cups prepared for same-day service and stored chilled.', 26, 'packaged', 'vegan', 'pickup-only', 'donor5@gmail.com', 'Hyderabad', 'Himayatnagar', 'Partner Support Desk', '500029', 'available', null, 0, 0, 29],
  ['80 Community Dinner Servings', 'Packed dinner trays from a citywide fundraiser event.', 80, 'cooked', 'vegetarian', 'flexible', 'donor1@gmail.com', 'Chennai', 'Adyar', 'Shakti Trust Shelter', '600020', 'claimed', 'ngohelp@trust.org', 1, 0, 30],
  ['20 Curd Rice Bowls', 'Curd rice bowls with pickle portions, best for same-day dinner support.', 20, 'cooked', 'vegetarian', 'pickup-only', 'donor7@gmail.com', 'Madurai', 'KK Nagar', 'Temple Annadhanam Counter', '625020', 'available', null, 0, 0, 31],
  ['45 Packed Thali Meals', 'Complete thali packs from a community kitchen outreach event.', 45, 'cooked', 'vegetarian', 'delivery-available', 'donor6@gmail.com', 'Delhi', 'Karol Bagh', 'North Community Kitchen', '110005', 'claimed', 'sahay@ngo.org', 1, 0, 32],
  ['12 Soup And Bread Combos', 'Evening soup cups with sealed bread portions from hotel service.', 12, 'beverages', 'vegetarian', 'pickup-only', 'donor11@gmail.com', 'Hyderabad', 'Banjara Hills', 'Central Pickup Circle', '500034', 'available', null, 0, 0, 33],
  ['36 Dry Ration Kits', 'Rice, dal, salt, oil, and spices packed for family support requests.', 36, 'packaged', 'vegetarian', 'delivery-available', 'donor12@gmail.com', 'Coimbatore', 'Peelamedu', 'Airport Catering Unit', '641014', 'available', null, 0, 0, 34],
  ['75 Veg Combo Meals', 'Corporate event meal packs ready for immediate same-day pickup.', 75, 'cooked', 'vegetarian', 'delivery-available', 'donor9@gmail.com', 'Bengaluru', 'Malleshwaram', 'CareChain Logistics Desk', '560003', 'claimed', 'carechain@ngo.org', 1, 0, 35],
];

const historicalFoodSeeds = [
  ['42 Rice Meal Packs', 'Dinner packs from a closed event already distributed to partner shelters.', 42, 'cooked', 'vegetarian', 'delivery-available', 'donor1@gmail.com', 'Chennai', 'T Nagar', 'Sri Lakshmi Wedding Hall', '600017', 'delivered', 'ngohelp@trust.org', 8],
  ['30 Grocery Relief Bags', 'Dry ration bags distributed during a community outreach drive.', 30, 'packaged', 'vegetarian', 'delivery-available', 'donor10@gmail.com', 'Chennai', 'Velachery', 'Family Mart Superstore', '600042', 'delivered', 'anbuillam@ngo.org', 12],
  ['18 Meal Boxes', 'Corporate lunch trays from last week already handed off successfully.', 18, 'cooked', 'vegetarian', 'pickup-only', 'donor2@gmail.com', 'Bengaluru', 'Indiranagar', 'East Hub Pickup Point', '560038', 'delivered', 'sevacares@ngo.org', 10],
  ['25 Bread Packs', 'Bakery surplus that expired after no pickup could be arranged.', 25, 'bakery', 'vegetarian', 'pickup-only', 'donor8@gmail.com', 'Mumbai', 'Andheri', 'Bread & Batch Bakery', '400058', 'expired', null, 6],
];

const contactSeeds = [
  ['Kalaivani R', 'support1@familymail.com', 'Need food support', 'We support 18 senior citizens in Adyar and need cooked dinner support for the next two days.', false, '', null, 1],
  ['Aravind M', 'support2@familymail.com', 'Want to volunteer', 'I am available with a bike on weekends in Velachery and can support pickup routes.', true, 'Thanks, please register via the volunteer form and our team will activate your profile.', 0, 2],
  ['Grace Outreach', 'graceoutreach@ngo.in', 'NGO registration inquiry', 'Please share the documents needed to onboard our shelter home in Bengaluru.', true, 'Please send your trust registration and service area details to complete onboarding.', 0, 3],
  ['Suhail Ahmed', 'support3@familymail.com', 'Need food support', 'Our apartment association has identified 7 daily wage families in Kukatpally needing grocery kits this week.', false, '', null, 4],
  ['Jaya Lakshmi', 'support4@familymail.com', 'Pickup scheduling help', 'We have a small wedding event in Chennai tomorrow night and want to understand pickup timing windows.', true, 'A coordinator will call you one hour before the scheduled collection window.', 0, 5],
  ['Noor Foundation', 'noorfoundation@trust.in', 'Partner collaboration', 'We can receive packaged breakfast food in Hyderabad on weekday mornings.', false, '', null, 6],
  ['Rahul P', 'support5@familymail.com', 'Appreciation', 'Your volunteer team completed a same-day pickup in Madurai for our neighborhood shelter. Thank you.', true, 'Thank you for sharing this feedback with the team.', 0, 7],
  ['Sneha S', 'support6@familymail.com', 'Want to volunteer', 'I can help with donor coordination calls from home after 6 PM on weekdays.', false, '', null, 8],
  ['Seva Nivas', 'sevanivas@ngo.in', 'Recurring meal request', 'We need recurring breakfast support for 24 children in Delhi during exam week.', false, '', null, 9],
  ['Mohammed Irfan', 'support7@familymail.com', 'Need food support', 'Can you help connect us with donors for weekend lunch support near Secunderabad?', true, 'We have shared your request with our Hyderabad operations desk.', 0, 10],
  ['Bhavya Rao', 'support8@familymail.com', 'Bulk donor onboarding', 'Our office cafeteria in Whitefield wants to list recurring surplus every Friday.', true, 'Please create a donor account and our admin will approve recurring posts.', 0, 11],
  ['Helping Hands Trust', 'helpinghands@ngo.in', 'Logistics support', 'We need two volunteers with bike support for late evening pickups in Coimbatore.', false, '', null, 12],
  ['Meera Joseph', 'support9@familymail.com', 'Food quality query', 'How long can packed meal boxes remain listed before they are archived automatically?', true, 'Available posts are archived automatically after expiry, and urgent alerts begin earlier.', 0, 13],
  ['Anand V', 'support10@familymail.com', 'Donation query', 'Can I post fruit crates and packaged milk together in one donation listing?', false, '', null, 14],
  ['Urban Relief Circle', 'urbanrelief@ngo.in', 'NGO registration inquiry', 'We operate a family shelter in Mumbai and want access to bakery and grocery donations.', false, '', null, 15],
];

const messageConversations = [
  {
    key: 'wedding-claim',
    postTitle: '80 Veg Meals',
    participants: ['donor1@gmail.com', 'ngohelp@trust.org'],
    messages: [
      ['ngohelp@trust.org', 'We can arrange pickup in 40 minutes. Are the trays already portioned?'],
      ['donor1@gmail.com', 'Yes, they are packed into insulated trays and labeled by preparation time.'],
      ['ngohelp@trust.org', 'Perfect. Our shelter van is on the way and will call on arrival.'],
    ],
  },
  {
    key: 'powai-route',
    postTitle: '35 Sandwich Trays',
    participants: ['donor4@gmail.com', 'volunteer14@gmail.com'],
    messages: [
      ['volunteer14@gmail.com', 'I can collect the sandwich trays and deliver them to MealBridge in 25 minutes.'],
      ['donor4@gmail.com', 'Thanks. Security has your name at the cafeteria loading bay.'],
      ['volunteer14@gmail.com', 'Confirmed. I will update once the crates are loaded.'],
    ],
  },
  {
    key: 'bengaluru-helpdesk',
    postTitle: '48 Mixed Meal Boxes',
    participants: ['sevacares@ngo.org', 'ops.admin@annamconnect.com'],
    messages: [
      ['sevacares@ngo.org', 'Can we mark this pickup urgent? Our shelter intake count increased tonight.'],
      ['ops.admin@annamconnect.com', 'Marked urgent. A volunteer is being routed from Whitefield now.'],
      ['sevacares@ngo.org', 'Received. We will keep the receiving team ready at the gate.'],
    ],
  },
  {
    key: 'hyderabad-pickup',
    postTitle: 'Wedding Leftover Meals',
    participants: ['donor5@gmail.com', 'volunteer10@gmail.com'],
    messages: [
      ['volunteer10@gmail.com', 'I am 15 minutes away from the banquet hall with insulated crates.'],
      ['donor5@gmail.com', 'Good. Please ask for the service manager at the rear entrance.'],
      ['volunteer10@gmail.com', 'Understood. I will confirm once the loading is complete.'],
    ],
  },
  {
    key: 'coimbatore-grocery',
    postTitle: '14 Grocery Starter Kits',
    participants: ['donor12@gmail.com', 'udhavifoundation@ngo.org'],
    messages: [
      ['udhavifoundation@ngo.org', 'Can these starter kits be split across two family clusters?'],
      ['donor12@gmail.com', 'Yes, each bag is labeled and easy to sort at delivery time.'],
      ['udhavifoundation@ngo.org', 'That works. Our field team will pick up at 5 PM sharp.'],
    ],
  },
  {
    key: 'delhi-followup',
    postTitle: '45 Packed Thali Meals',
    participants: ['sahay@ngo.org', 'support.admin@annamconnect.com'],
    messages: [
      ['sahay@ngo.org', 'The volunteer reached us. Should we archive after distribution is complete?'],
      ['support.admin@annamconnect.com', 'Yes. Once the final handoff is done, the admin team will close the record.'],
      ['sahay@ngo.org', 'Understood. We will send completion confirmation in an hour.'],
    ],
  },
  {
    key: 'chennai-volunteer',
    postTitle: '55 Breakfast Idli Packs',
    participants: ['donor10@gmail.com', 'volunteer1@gmail.com'],
    messages: [
      ['volunteer1@gmail.com', 'I can take the idli packs to Anbu Illam before 8:30 AM.'],
      ['donor10@gmail.com', 'Great. The cartons are stacked near the store dispatch door.'],
      ['volunteer1@gmail.com', 'Pickup confirmed. ETA to the care home is 20 minutes.'],
    ],
  },
];

const notificationSeeds = [
  ['ngohelp@trust.org', 'food_nearby', 'New donation posted near you', '80 Veg Meals is available for pickup near T Nagar.', { foodPostTitle: '80 Veg Meals' }, false, null, 0],
  ['donor1@gmail.com', 'food_claimed', 'Your donation has been matched', 'Shakti Trust confirmed pickup for 80 Veg Meals.', { foodPostTitle: '80 Veg Meals' }, true, 0, 0],
  ['volunteer10@gmail.com', 'shift_reminder', 'Pickup assigned', 'Wedding Leftover Meals is ready for pickup from City Feast Banquets.', { foodPostTitle: 'Wedding Leftover Meals' }, false, null, 0],
  ['ops.admin@annamconnect.com', 'message', 'New message', 'Seva Cares Bengaluru asked for urgent support on a Whitefield pickup.', { conversation: 'bengaluru-helpdesk' }, false, null, 0],
  ['donor10@gmail.com', 'expiry_reminder', 'Post expiring soon', 'Milk Packets is expiring in under 2 hours. Please confirm a pickup soon.', { foodPostTitle: 'Milk Packets' }, false, null, 0],
  ['normaluser1@gmail.com', 'food_nearby', 'Fresh breakfast support nearby', '55 Breakfast Idli Packs is now available in Perungudi.', { foodPostTitle: '55 Breakfast Idli Packs' }, false, null, 0],
  ['shareplate@ngo.org', 'food_nearby', 'Large cooked meal donation nearby', 'Wedding Leftover Meals is available near Gachibowli.', { foodPostTitle: 'Wedding Leftover Meals' }, true, 0, 0],
  ['volunteer14@gmail.com', 'shift_reminder', 'Delivery window approaching', '35 Sandwich Trays should be delivered to MealBridge within the next 45 minutes.', { foodPostTitle: '35 Sandwich Trays' }, false, null, 0],
  ['support.admin@annamconnect.com', 'message', 'NGO follow-up received', 'Sahay Delhi Collective confirmed the volunteer handoff status.', { conversation: 'delhi-followup' }, true, 0, 0],
  ['carechain@ngo.org', 'food_claimed', 'Pickup confirmed', '75 Veg Combo Meals has been assigned and the donor is ready for handoff.', { foodPostTitle: '75 Veg Combo Meals' }, false, null, 0],
  ['volunteer1@gmail.com', 'shift_reminder', 'Morning route reminder', '55 Breakfast Idli Packs is ready now at Family Mart Superstore.', { foodPostTitle: '55 Breakfast Idli Packs' }, false, null, 0],
  ['normaluser5@gmail.com', 'food_claimed', 'Claim accepted', '60 Dinner Plates has been reserved for your family support request.', { foodPostTitle: '60 Dinner Plates' }, true, 0, 0],
];

const ratingPlans = [
  ['donor1@gmail.com', [['ngohelp@trust.org', 5, 'Consistently well-packed and timely donations.'], ['admin@annamconnect.com', 5, 'Reliable wedding surplus partner with clean handoffs.']]],
  ['donor2@gmail.com', [['sevacares@ngo.org', 5, 'Very responsive and clear on pickup instructions.'], ['volunteer7@gmail.com', 4, 'Good coordination and labeling.']]],
  ['donor3@gmail.com', [['udhavifoundation@ngo.org', 4, 'Produce quality was fresh and distribution-ready.']]],
  ['donor4@gmail.com', [['mealbridge@ngo.org', 5, 'Corporate cafeteria meals arrived on time and were neatly packed.']]],
  ['donor5@gmail.com', [['shareplate@ngo.org', 5, 'Large banquet donation handled with strong hygiene standards.']]],
  ['donor6@gmail.com', [['sahay@ngo.org', 4, 'Helpful support for recurring shelter requests.']]],
  ['donor7@gmail.com', [['hopemission@ngo.org', 5, 'Temple kitchen support has been consistently generous.']]],
  ['donor9@gmail.com', [['carechain@ngo.org', 5, 'Reliable office meal donor with timely updates.']]],
  ['donor10@gmail.com', [['anbuillam@ngo.org', 4, 'Good breakfast support and accurate timing.']]],
  ['donor12@gmail.com', [['udhavifoundation@ngo.org', 5, 'Ration kits were thoughtfully prepared for families.']]],
];

const donationCountStatuses = new Set(['claimed', 'delivered']);

const userSeedEmails = seedUsers.map((item) => item.email);
const volunteerSeedEmails = volunteerProfiles.map((item) => item[0]);
const contactSeedEmails = unique(contactSeeds.map((item) => item[1]));

const counts = {
  users: { created: 0, updated: 0 },
  foodPosts: { created: 0, updated: 0 },
  volunteers: { created: 0, updated: 0 },
  contacts: { created: 0, updated: 0 },
  messages: { created: 0, updated: 0 },
  notifications: { created: 0, updated: 0 },
  reset: {},
};

const saveWithCount = async (doc, bucket, isNew) => {
  await doc.save();
  counts[bucket][isNew ? 'created' : 'updated'] += 1;
  return doc;
};

const upsertUser = async (seed, index) => {
  let user = await User.findOne({ email: seed.email });
  const isNew = !user;

  if (!user) {
    user = new User();
  }

  const location = buildLocation(seed.city, seed.area, seed.landmark, seed.pincode);

  user.name = seed.name;
  user.email = seed.email.toLowerCase();
  user.password = SEED_PASSWORD;
  user.phone = createPhoneNumber(index + 1);
  user.role = seed.role;
  user.address = `${seed.address}. ${location.address}`;
  user.avatarUrl = seed.avatarUrl || '';
  user.language = seed.language || 'en';
  user.savedLocation = {
    address: location.address,
    type: 'Point',
    coordinates: location.coordinates.coordinates,
  };
  user.savedRadiusKm = seed.savedRadiusKm || 10;
  user.savedSearches = seed.savedSearches || [];
  user.badges = (seed.badges || []).map((badge) => ({
    ...badge,
    awardedAt: dateDaysAgo(20),
  }));
  user.notificationPreferences = {
    pushEnabled: true,
    emailEnabled: true,
  };
  user.refreshTokens = [];
  user.passwordResetToken = '';
  user.passwordResetExpiresAt = null;
  user.emailVerificationToken = '';
  user.emailVerificationExpiresAt = null;
  user.isEmailVerified = true;
  user.googleId = '';
  user.isActive = true;
  user.stats = {
    successfulDonations: 0,
    successfulClaims: 0,
    volunteerSessions: seed.volunteerSessions || 0,
    volunteerHours: seed.volunteerHours || 0,
    totalExchanges: 0,
  };

  return saveWithCount(user, 'users', isNew);
};

const resetSeedData = async () => {
  const seededUsers = await User.find({ email: { $in: userSeedEmails } }).select('_id');
  const seededUserIds = seededUsers.map((item) => item._id);

  const seededPosts = await FoodPost.find({
    $or: [{ postedBy: { $in: seededUserIds } }, { claimedBy: { $in: seededUserIds } }],
  }).select('_id');
  const seededPostIds = seededPosts.map((item) => item._id);

  const notificationResult = await Notification.deleteMany({
    $or: [{ user: { $in: seededUserIds } }, { 'meta.seedSource': SEED_SOURCE }],
  });
  const messageResult = await Message.deleteMany({
    $or: [
      { foodPost: { $in: seededPostIds } },
      { sender: { $in: seededUserIds } },
      { recipient: { $in: seededUserIds } },
      { participants: { $in: seededUserIds } },
    ],
  });
  const contactResult = await Contact.deleteMany({ email: { $in: contactSeedEmails } });
  const volunteerResult = await Volunteer.deleteMany({ email: { $in: volunteerSeedEmails } });
  const foodPostResult = await FoodPost.deleteMany({
    $or: [{ _id: { $in: seededPostIds } }, { postedBy: { $in: seededUserIds } }],
  });
  const userResult = await User.deleteMany({ email: { $in: userSeedEmails } });

  counts.reset = {
    notifications: notificationResult.deletedCount || 0,
    messages: messageResult.deletedCount || 0,
    contacts: contactResult.deletedCount || 0,
    volunteers: volunteerResult.deletedCount || 0,
    foodPosts: foodPostResult.deletedCount || 0,
    users: userResult.deletedCount || 0,
  };
};

const seedFoodPosts = async (userMap) => {
  const posts = new Map();

  const persistFoodSeed = async (seed, variant = 'live') => {
    const title = seed[0];
    const description = seed[1];
    const quantityValue = seed[2];
    const category = seed[3];
    const dietaryType = seed[4];
    const deliveryOption = seed[5];
    const donorEmail = seed[6];
    const city = seed[7];
    const area = seed[8];
    const landmark = seed[9];
    const pincode = seed[10];
    const lifecycle = seed[11];
    const claimedByEmail = seed[12];
    const daysUntilExpiry = variant === 'live' ? seed[13] ?? 1 : 0;
    const moderationAge = variant === 'live' ? seed[14] ?? 0 : 0;
    const serial = variant === 'live' ? seed[15] ?? 0 : seed[13] ?? 0;

    const donor = userMap.get(donorEmail);
    const claimant = claimedByEmail ? userMap.get(claimedByEmail) : null;
    const location = buildLocation(city, area, landmark, pincode);
    const filter = { title, postedBy: donor._id, 'location.address': location.address };

    let post = await FoodPost.findOne(filter);
    const isNew = !post;

    if (!post) {
      post = new FoodPost(filter);
    }

    const createdAt = variant === 'live' ? dateDaysAgo(5 + serial, serial % 6) : dateDaysAgo(30 + serial, 2);
    const expiresAt =
      variant === 'live'
        ? daysUntilExpiry === 0
          ? dateHoursFromNow(2 + (serial % 3))
          : dateDaysFromNow(daysUntilExpiry, serial % 4)
        : new Date(Date.now() - (2 + serial) * 24 * 60 * 60 * 1000);

    post.title = title;
    post.description = description;
    post.quantityValue = quantityValue;
    post.quantity = title.toLowerCase().includes('meal') || title.toLowerCase().includes('rice')
      ? `${quantityValue} portions`
      : `${quantityValue} units`;
    post.quantityBand = getQuantityBand(quantityValue);
    post.category = category;
    post.dietaryType = dietaryType;
    post.deliveryOption = deliveryOption;
    post.location = {
      address: location.address,
      city: location.city,
      pincode: location.pincode,
      landmark: location.landmark,
      lat: location.lat,
      lng: location.lng,
      coordinates: location.coordinates,
    };
    post.images = pickImages(category, category === 'cooked' ? 2 : 1);
    post.postedBy = donor._id;
    post.expiresAt = expiresAt;
    post.availabilityWindow = getAvailabilityWindow(expiresAt);
    post.contact = {
      name: donor.name,
      phone: donor.phone,
    };
    post.moderationStatus = moderationAge > 0 ? 'pending' : serial % 17 === 0 ? 'flagged' : 'approved';
    post.isApproved = post.moderationStatus === 'approved';
    post.flags =
      post.moderationStatus === 'flagged'
        ? [{ reason: 'Needs admin review for large banquet surplus', createdAt: dateDaysAgo(1) }]
        : [];
    post.claimedBy = null;
    post.claimedAt = null;
    post.archivedAt = null;

    if (lifecycle === 'claimed') {
      post.status = 'claimed';
      post.claimedBy = claimant?._id || null;
      post.claimedAt = dateDaysAgo(Math.max(serial % 5, 1), 1);
      post.isExpiringSoon = false;
    } else if (lifecycle === 'delivered') {
      post.status = 'archived';
      post.claimedBy = claimant?._id || null;
      post.claimedAt = dateDaysAgo(3 + (serial % 3), 1);
      post.archivedAt = dateDaysAgo(2 + (serial % 2), 2);
      post.isExpiringSoon = false;
      post.moderationStatus = 'approved';
      post.isApproved = true;
    } else if (lifecycle === 'expired') {
      post.status = 'archived';
      post.archivedAt = dateDaysAgo(1, 2);
      post.isExpiringSoon = false;
      post.moderationStatus = 'approved';
      post.isApproved = true;
    } else {
      post.status = 'available';
    }

    post.isExpiringSoon = post.status === 'available' && expiresAt.getTime() - Date.now() <= 2 * 60 * 60 * 1000;

    if (isNew) {
      post.createdAt = createdAt;
    }

    await saveWithCount(post, 'foodPosts', isNew);
    posts.set(title, post);
  };

  for (const seed of foodSeeds) {
    await persistFoodSeed(seed, 'live');
  }

  for (const seed of historicalFoodSeeds) {
    await persistFoodSeed(seed, 'history');
  }

  return posts;
};

const applyUserRatingsAndStats = async (userMap, postMap) => {
  const donationCounts = new Map();
  const claimCounts = new Map();

  for (const post of postMap.values()) {
    if (donationCountStatuses.has(post.status) && post.claimedBy) {
      donationCounts.set(String(post.postedBy), (donationCounts.get(String(post.postedBy)) || 0) + 1);
      claimCounts.set(String(post.claimedBy), (claimCounts.get(String(post.claimedBy)) || 0) + 1);
    }
  }

  for (const seed of seedUsers) {
    const user = userMap.get(seed.email);
    const donationCount = donationCounts.get(String(user._id)) || 0;
    const claimCount = claimCounts.get(String(user._id)) || 0;

    user.stats = {
      successfulDonations: donationCount,
      successfulClaims: claimCount,
      volunteerSessions: seed.volunteerSessions || 0,
      volunteerHours: seed.volunteerHours || 0,
      totalExchanges: donationCount + claimCount + (seed.volunteerSessions || 0),
    };
    user.ratings = [];
  }

  for (const [targetEmail, ratingItems] of ratingPlans) {
    const user = userMap.get(targetEmail);
    user.ratings = ratingItems.map(([ratedByEmail, rating, comment], index) => ({
      ratedBy: userMap.get(ratedByEmail)._id,
      rating,
      comment,
      createdAt: dateDaysAgo(20 - index),
    }));

    if (user.stats.successfulDonations >= 4) {
      user.badges = [
        ...user.badges,
        {
          code: 'trusted-donor',
          label: 'Trusted Donor',
          description: 'Recognized for dependable, high-quality food contributions.',
          awardedAt: dateDaysAgo(5),
        },
      ];
    }
  }

  for (const user of userMap.values()) {
    await user.save();
  }
};

const seedVolunteers = async (userMap) => {
  for (const [email, availability, assignedShift, skills] of volunteerProfiles) {
    const user = userMap.get(email);
    let volunteer = await Volunteer.findOne({ email });
    const isNew = !volunteer;

    if (!volunteer) {
      volunteer = new Volunteer();
    }

    volunteer.name = user.name;
    volunteer.email = user.email;
    volunteer.phone = user.phone;
    volunteer.area = seedUsers.find((item) => item.email === email).area;
    volunteer.city = seedUsers.find((item) => item.email === email).city;
    volunteer.availability = availability;
    volunteer.skills = skills;
    volunteer.applicationStatus = skills.includes('quick response') || skills.includes('car driver') ? 'approved' : 'approved';
    volunteer.assignedShift = assignedShift;
    volunteer.volunteerHours = seedUsers.find((item) => item.email === email).volunteerHours || 0;
    volunteer.isActive = true;

    await saveWithCount(volunteer, 'volunteers', isNew);
  }
};

const seedContacts = async () => {
  for (const [name, email, subject, message, isRead, adminReply, replyOffsetDays, serial] of contactSeeds) {
    let contact = await Contact.findOne({ email, subject, message });
    const isNew = !contact;

    if (!contact) {
      contact = new Contact();
    }

    contact.name = name;
    contact.email = email.toLowerCase();
    contact.subject = subject;
    contact.message = message;
    contact.isRead = isRead;
    contact.adminReply = adminReply;
    contact.repliedAt = isRead && replyOffsetDays !== null ? dateDaysAgo(replyOffsetDays, 1) : null;

    if (isNew) {
      contact.createdAt = dateDaysAgo(serial + 1, 1);
    }

    await saveWithCount(contact, 'contacts', isNew);
  }
};

const seedMessages = async (userMap, postMap) => {
  for (const conversation of messageConversations) {
    const post = postMap.get(conversation.postTitle);
    const [userAEmail, userBEmail] = conversation.participants;
    const userA = userMap.get(userAEmail);
    const userB = userMap.get(userBEmail);
    const roomId = buildRoomId(post._id, userA._id, userB._id);

    for (let index = 0; index < conversation.messages.length; index += 1) {
      const [senderEmail, body] = conversation.messages[index];
      const sender = userMap.get(senderEmail);
      const recipient = String(sender._id) === String(userA._id) ? userB : userA;
      let message = await Message.findOne({ roomId, sender: sender._id, body });
      const isNew = !message;

      if (!message) {
        message = new Message();
      }

      message.roomId = roomId;
      message.foodPost = post._id;
      message.participants = [userA._id, userB._id];
      message.sender = sender._id;
      message.recipient = recipient._id;
      message.body = body;
      message.readBy =
        index === conversation.messages.length - 1
          ? [sender._id]
          : [sender._id, recipient._id];

      if (isNew) {
        message.createdAt = dateDaysAgo(2 + index, 2 + index);
      }

      await saveWithCount(message, 'messages', isNew);
    }
  }
};

const seedNotifications = async (userMap, postMap) => {
  for (const [email, type, title, body, meta, isRead, readOffsetDays, serial] of notificationSeeds) {
    const user = userMap.get(email);
    let notification = await Notification.findOne({ user: user._id, type, title });
    const isNew = !notification;

    if (!notification) {
      notification = new Notification();
    }

    const linkedPost = meta.foodPostTitle ? postMap.get(meta.foodPostTitle) : null;

    notification.user = user._id;
    notification.type = type;
    notification.title = title;
    notification.body = body;
    notification.meta = {
      ...meta,
      foodPostId: linkedPost ? String(linkedPost._id) : meta.foodPostId,
      seedSource: SEED_SOURCE,
    };
    notification.isRead = isRead;
    notification.readAt = isRead && readOffsetDays !== null ? dateDaysAgo(readOffsetDays, 1) : null;

    if (isNew) {
      notification.createdAt = dateDaysAgo(serial + 1, 2);
    }

    await saveWithCount(notification, 'notifications', isNew);
  }
};

const summarize = () => {
  console.log('');
  console.log('Seed completed successfully.');
  console.log(`Mode: ${SHOULD_RESET ? 'reset-and-seed' : 'seed-only'}`);
  if (SHOULD_RESET) {
    console.log(`Reset counts: ${JSON.stringify(counts.reset)}`);
  }
  console.log(`Users: ${counts.users.created} created, ${counts.users.updated} updated`);
  console.log(`FoodPosts: ${counts.foodPosts.created} created, ${counts.foodPosts.updated} updated`);
  console.log(`Volunteers: ${counts.volunteers.created} created, ${counts.volunteers.updated} updated`);
  console.log(`Contacts: ${counts.contacts.created} created, ${counts.contacts.updated} updated`);
  console.log(`Messages: ${counts.messages.created} created, ${counts.messages.updated} updated`);
  console.log(`Notifications: ${counts.notifications.created} created, ${counts.notifications.updated} updated`);
  console.log('');
  console.log('Demo accounts:');
  console.log(`- Admin: admin@annamconnect.com / ${SEED_PASSWORD}`);
  console.log(`- Donor: donor1@gmail.com / ${SEED_PASSWORD}`);
  console.log(`- NGO/Receiver: ngohelp@trust.org / ${SEED_PASSWORD}`);
  console.log(`- Volunteer: volunteer1@gmail.com / ${SEED_PASSWORD}`);
  console.log(`- Recipient user: normaluser1@gmail.com / ${SEED_PASSWORD}`);
};

const main = async () => {
  try {
    await connectDB();

    if (SHOULD_RESET) {
      await resetSeedData();
    }

    const userMap = new Map();
    for (let index = 0; index < seedUsers.length; index += 1) {
      const user = await upsertUser(seedUsers[index], index);
      userMap.set(seedUsers[index].email, user);
    }

    const postMap = await seedFoodPosts(userMap);
    await applyUserRatingsAndStats(userMap, postMap);
    await seedVolunteers(userMap);
    await seedContacts();
    await seedMessages(userMap, postMap);
    await seedNotifications(userMap, postMap);

    summarize();
  } catch (error) {
    console.error('Mock data seed failed.');
    console.error(error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

await main();
