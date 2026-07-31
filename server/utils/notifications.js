import { getSocketServer } from '../config/socket.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { calculateDistanceKm, matchesSavedSearch } from './food.js';

export const pushNotification = async ({ userId, type, title, body, meta = {} }) => {
  const notification = await Notification.create({
    user: userId,
    type,
    title,
    body,
    meta,
  });

  const io = getSocketServer();
  if (io) {
    io.to(`user:${userId}`).emit('notification:new', notification.toJSON());
  }

  return notification;
};

export const emitNearbyFoodNotifications = async (foodPost) => {
  const coordinates = foodPost.location?.coordinates?.coordinates;
  if (!coordinates?.length) {
    return;
  }

  const [lng, lat] = coordinates;
  const nearbyUsers = await User.find({
    _id: { $ne: foodPost.postedBy },
    role: { $in: ['recipient', 'volunteer', 'admin'] },
    'savedLocation.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [lng, lat],
        },
        $maxDistance: 25000,
      },
    },
  }).select('_id savedLocation savedRadiusKm savedSearches');

  await Promise.all(
    nearbyUsers.map(async (user) => {
      const userCoordinates = user.savedLocation?.coordinates;
      if (!userCoordinates?.length) {
        return;
      }

      const distanceKm = calculateDistanceKm(
        { lat: userCoordinates[1], lng: userCoordinates[0] },
        { lat, lng },
      );

      if (!distanceKm || distanceKm > (user.savedRadiusKm || 10)) {
        return;
      }

      if (!matchesSavedSearch(user.savedSearches, foodPost)) {
        return;
      }

      await pushNotification({
        userId: user._id,
        type: 'food_nearby',
        title: 'New food posted near you',
        body: `${foodPost.title} is available ${distanceKm} km away in ${foodPost.location.city}.`,
        meta: {
          foodPostId: String(foodPost._id),
          distanceKm,
        },
      });
    }),
  );
};
