import { getSocketServer } from '../config/socket.js';
import FoodPost from '../models/FoodPost.js';
import Message from '../models/Message.js';
import { pushNotification } from '../utils/notifications.js';

const buildRoomId = (foodPostId, userA, userB) => {
  const orderedUsers = [String(userA), String(userB)].sort();
  return `food:${foodPostId}:${orderedUsers.join(':')}`;
};

export const createOrGetRoom = async (req, res, next) => {
  try {
    const { foodPostId } = req.body;

    const foodPost = await FoodPost.findById(foodPostId).populate('postedBy', 'name avatarUrl');
    if (!foodPost) {
      res.status(404);
      throw new Error('Food post not found');
    }

    const roomId = buildRoomId(foodPost._id, req.user._id, foodPost.postedBy._id);
    const participants = [String(req.user._id), String(foodPost.postedBy._id)];

    res.status(200).json({
      success: true,
      data: {
        roomId,
        foodPostId: String(foodPost._id),
        participants,
        recipientId: String(foodPost.postedBy._id),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMessageThreads = async (req, res, next) => {
  try {
    const threads = await Message.aggregate([
      {
        $match: {
          participants: req.user._id,
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: '$roomId',
          latestMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$sender', req.user._id] },
                    { $not: [{ $in: [req.user._id, '$readBy'] }] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $replaceRoot: {
          newRoot: {
            roomId: '$_id',
            latestMessage: '$latestMessage',
            unreadCount: '$unreadCount',
          },
        },
      },
      {
        $sort: { 'latestMessage.createdAt': -1 },
      },
    ]);

    res.status(200).json({
      success: true,
      data: threads,
    });
  } catch (error) {
    next(error);
  }
};

export const getMessagesForRoom = async (req, res, next) => {
  try {
    const messages = await Message.find({
      roomId: req.params.roomId,
      participants: req.user._id,
    })
      .populate('sender', 'name avatarUrl role')
      .populate('recipient', 'name avatarUrl role')
      .sort({ createdAt: 1 });

    await Message.updateMany(
      {
        roomId: req.params.roomId,
        participants: req.user._id,
        readBy: { $ne: req.user._id },
      },
      {
        $addToSet: { readBy: req.user._id },
      },
    );

    res.status(200).json({
      success: true,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

export const sendMessage = async (req, res, next) => {
  try {
    const { roomId, foodPostId, body, recipientId } = req.body;

    if (!roomId || !foodPostId || !body || !recipientId) {
      res.status(400);
      throw new Error('roomId, foodPostId, body, and recipientId are required');
    }

    const message = await Message.create({
      roomId,
      foodPost: foodPostId,
      participants: [req.user._id, recipientId],
      sender: req.user._id,
      recipient: recipientId,
      body,
      readBy: [req.user._id],
    });

    const populated = await Message.findById(message._id)
      .populate('sender', 'name avatarUrl role')
      .populate('recipient', 'name avatarUrl role');

    const io = getSocketServer();
    if (io) {
      io.to(roomId).emit('message:new', populated.toJSON());
      io.to(`user:${recipientId}`).emit('message:badge');
    }

    await pushNotification({
      userId: recipientId,
      type: 'message',
      title: 'New message',
      body: `${req.user.name} sent you a message.`,
      meta: {
        roomId,
        foodPostId,
      },
    });

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};
