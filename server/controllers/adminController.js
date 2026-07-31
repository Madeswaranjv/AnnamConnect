import Contact from '../models/Contact.js';
import FoodPost from '../models/FoodPost.js';
import User from '../models/User.js';
import Volunteer from '../models/Volunteer.js';

export const getAdminOverview = async (req, res, next) => {
  try {
    const [users, posts, volunteers, reports, contacts] = await Promise.all([
      User.countDocuments(),
      FoodPost.countDocuments(),
      Volunteer.countDocuments(),
      FoodPost.countDocuments({ moderationStatus: 'flagged' }),
      Contact.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      data: { users, posts, volunteers, reports, contacts },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

export const updateAdminUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (req.body.isActive !== undefined) user.isActive = req.body.isActive;
    if (req.body.role !== undefined) user.role = req.body.role;

    await user.save();

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

export const getAdminFoodPosts = async (req, res, next) => {
  try {
    const posts = await FoodPost.find()
      .populate('postedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: posts });
  } catch (error) {
    next(error);
  }
};

export const moderateFoodPost = async (req, res, next) => {
  try {
    const post = await FoodPost.findById(req.params.id);
    if (!post) {
      res.status(404);
      throw new Error('Food post not found');
    }

    if (req.body.moderationStatus) {
      post.moderationStatus = req.body.moderationStatus;
      post.isApproved = req.body.moderationStatus === 'approved';
    }

    if (req.body.flagReason) {
      post.flags.push({
        reason: req.body.flagReason,
      });
    }

    await post.save();

    res.status(200).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
};

export const getAdminVolunteers = async (req, res, next) => {
  try {
    const volunteers = await Volunteer.find().sort({ joinedAt: -1 });
    res.status(200).json({ success: true, data: volunteers });
  } catch (error) {
    next(error);
  }
};

export const updateAdminVolunteer = async (req, res, next) => {
  try {
    const volunteer = await Volunteer.findById(req.params.id);
    if (!volunteer) {
      res.status(404);
      throw new Error('Volunteer not found');
    }

    if (req.body.applicationStatus !== undefined) volunteer.applicationStatus = req.body.applicationStatus;
    if (req.body.assignedShift !== undefined) volunteer.assignedShift = req.body.assignedShift;
    if (req.body.isActive !== undefined) volunteer.isActive = req.body.isActive;

    await volunteer.save();

    res.status(200).json({ success: true, data: volunteer });
  } catch (error) {
    next(error);
  }
};

export const getAdminContacts = async (req, res, next) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: contacts });
  } catch (error) {
    next(error);
  }
};

export const replyAdminContact = async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      res.status(404);
      throw new Error('Contact message not found');
    }

    contact.adminReply = req.body.adminReply || '';
    contact.isRead = true;
    contact.repliedAt = new Date();
    await contact.save();

    res.status(200).json({ success: true, data: contact });
  } catch (error) {
    next(error);
  }
};
