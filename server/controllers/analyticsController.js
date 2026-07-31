import FoodPost from '../models/FoodPost.js';
import User from '../models/User.js';
import Volunteer from '../models/Volunteer.js';

export const getAnalyticsOverview = async (req, res, next) => {
  try {
    const [foodStats, volunteerCount, userCount, monthlyPosts, categoryBreakdown, regionBreakdown] = await Promise.all([
      FoodPost.aggregate([
        {
          $group: {
            _id: null,
            totalPosts: { $sum: 1 },
            totalMealsSaved: { $sum: '$quantityValue' },
            totalKgRescued: { $sum: { $divide: ['$quantityValue', 2] } },
          },
        },
      ]),
      Volunteer.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: true }),
      FoodPost.aggregate([
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            posts: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      FoodPost.aggregate([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),
      FoodPost.aggregate([
        {
          $group: {
            _id: '$location.city',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    const stats = foodStats[0] || { totalPosts: 0, totalMealsSaved: 0, totalKgRescued: 0 };
    const citiesCovered = new Set(regionBreakdown.map((item) => item._id).filter(Boolean)).size;

    res.status(200).json({
      success: true,
      data: {
        totalMealsSaved: Math.round(stats.totalMealsSaved),
        totalKgRescued: Math.round(stats.totalKgRescued),
        activeVolunteers: volunteerCount,
        citiesCovered,
        totalUsers: userCount,
        monthlyPosts: monthlyPosts.map((item) => ({
          month: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
          posts: item.posts,
        })),
        topCategories: categoryBreakdown.map((item) => ({
          category: item._id,
          count: item.count,
        })),
        donationsByRegion: regionBreakdown.map((item) => ({
          region: item._id || 'Unknown',
          count: item.count,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUserAnalytics = async (req, res, next) => {
  try {
    const userId = req.params.id;

    const [user, donations] = await Promise.all([
      User.findById(userId).select('name ratings badges stats'),
      FoodPost.find({ postedBy: userId }).sort({ createdAt: -1 }).lean(),
    ]);

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    res.status(200).json({
      success: true,
      data: {
        user,
        impact: {
          mealsSaved: donations.reduce((sum, item) => sum + (item.quantityValue || 0), 0),
          donationHistory: donations,
          volunteerHours: user.stats.volunteerHours,
          badges: user.badges,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
