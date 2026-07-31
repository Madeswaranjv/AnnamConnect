import compression from 'compression';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import http from 'http';
import cron from 'node-cron';
import { Server } from 'socket.io';
import rateLimit from 'express-rate-limit';
import { connectDB } from './config/db.js';
import { setSocketServer } from './config/socket.js';
import { syncExpiredPosts } from './controllers/foodController.js';
import FoodPost from './models/FoodPost.js';
import authRoutes from './routes/authRoutes.js';
import foodRoutes from './routes/foodRoutes.js';
import volunteerRoutes from './routes/volunteerRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import ratingRoutes from './routes/ratingRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { pushNotification } from './utils/notifications.js';

dotenv.config();
await connectDB();

const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URLS || 'http://localhost:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

setSocketServer(io);

io.on('connection', (socket) => {
  const userId = socket.handshake.auth?.userId;

  if (userId) {
    socket.join(`user:${userId}`);
  }

  socket.on('room:join', (roomId) => {
    socket.join(roomId);
  });
});

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many auth attempts. Please try again later.',
  },
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AnnamConnect API is running',
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/volunteers', volunteerRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

cron.schedule('0 * * * *', async () => {
  await syncExpiredPosts();

  const threshold = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const expiringSoon = await FoodPost.find({
    status: 'available',
    expiresAt: { $gte: new Date(), $lte: threshold },
    isExpiringSoon: true,
  }).select('_id title postedBy');

  await Promise.all(
    expiringSoon.map((post) =>
      pushNotification({
        userId: post.postedBy,
        type: 'expiry_reminder',
        title: 'Volunteer shift reminder',
        body: `${post.title} is expiring in under 2 hours.`,
        meta: {
          foodPostId: String(post._id),
        },
      }),
    ),
  );
});

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the existing server process and retry.`);
    process.exit(1);
  }

  console.error(error);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
