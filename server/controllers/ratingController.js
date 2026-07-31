import User from '../models/User.js';

const badgeCatalog = [
  {
    code: 'first-share',
    label: 'First Share',
    description: 'Completed your first food post.',
    condition: (user) => user.stats.successfulDonations >= 1,
  },
  {
    code: 'food-hero',
    label: 'Food Hero',
    description: 'Completed 10 donations.',
    condition: (user) => user.stats.successfulDonations >= 10,
  },
  {
    code: 'super-donor',
    label: 'Super Donor',
    description: 'Completed 50 donations.',
    condition: (user) => user.stats.successfulDonations >= 50,
  },
  {
    code: 'community-pillar',
    label: 'Community Pillar',
    description: 'Completed 25 volunteer sessions.',
    condition: (user) => user.stats.volunteerSessions >= 25,
  },
  {
    code: 'top-rated',
    label: 'Top Rated',
    description: 'Maintained a 4.8+ rating with 20+ reviews.',
    condition: (user) => user.averageRating >= 4.8 && user.ratings.length >= 20,
  },
];

const ensureBadges = (user) => {
  for (const badge of badgeCatalog) {
    if (badge.condition(user) && !user.badges.some((item) => item.code === badge.code)) {
      user.badges.push({
        code: badge.code,
        label: badge.label,
        description: badge.description,
      });
    }
  }
};

export const submitRating = async (req, res, next) => {
  try {
    const { userId, rating, comment } = req.body;

    if (!userId || !rating) {
      res.status(400);
      throw new Error('userId and rating are required');
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      res.status(404);
      throw new Error('User not found');
    }

    const existingRating = targetUser.ratings.find(
      (item) => item.ratedBy.toString() === req.user._id.toString(),
    );

    if (existingRating) {
      existingRating.rating = rating;
      existingRating.comment = comment || '';
      existingRating.createdAt = new Date();
    } else {
      targetUser.ratings.push({
        ratedBy: req.user._id,
        rating,
        comment: comment || '',
      });
    }

    ensureBadges(targetUser);
    await targetUser.save();

    res.status(201).json({
      success: true,
      data: targetUser,
    });
  } catch (error) {
    next(error);
  }
};

export const getUserRatings = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).populate('ratings.ratedBy', 'name avatarUrl');

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    res.status(200).json({
      success: true,
      data: {
        averageRating: user.averageRating,
        trustScore: user.trustScore,
        isVerifiedDonor: user.isVerifiedDonor,
        totalReviews: user.ratings.length,
        ratings: user.ratings,
      },
    });
  } catch (error) {
    next(error);
  }
};
