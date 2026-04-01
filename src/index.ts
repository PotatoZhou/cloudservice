import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { config } from './config';
import logger from './lib/logger';
import prisma from './lib/prisma';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/auth';
import floorRoutes from './routes/floors';
import stallRoutes from './routes/stalls';
import commentRoutes from './routes/comments';
import adminRoutes from './routes/admin';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { code: 429, message: 'Too many requests' }
});
app.use(limiter);

app.use('/api/auth', authRoutes);
app.use('/api/floors', floorRoutes);
app.use('/api/stalls', stallRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/admin', adminRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(errorHandler);

async function seedData() {
  const existingFloors = await prisma.floor.count();
  if (existingFloors > 0) {
    logger.info('Data already seeded, skipping...');
    return;
  }

  logger.info('Seeding initial data...');

  const floors = await Promise.all([
    prisma.floor.create({ data: { name: '1楼', description: '快餐、面食、饮品' } }),
    prisma.floor.create({ data: { name: '2楼', description: '特色小吃、甜品' } }),
    prisma.floor.create({ data: { name: '3楼', description: '精品套餐、地方菜系' } })
  ]);

  await prisma.stall.createMany({
    data: [
      {
        floorId: floors[0].id,
        name: '老王快餐',
        description: '经典家常菜，营养健康，价格实惠',
        images: ['https://picsum.photos/400/300?random=1'],
        category: '快餐',
        location: '1楼A区01号',
        businessHours: '07:00-20:00',
        phone: '13800138001',
        avgPrice: 15,
        rating: 4.8,
        ratingCount: 256,
        commentCount: 128,
        status: 'ACTIVE'
      },
      {
        floorId: floors[0].id,
        name: '兰州拉面',
        description: '正宗兰州风味，手工拉面，汤鲜面劲',
        images: ['https://picsum.photos/400/300?random=3'],
        category: '面食',
        location: '1楼B区05号',
        businessHours: '07:00-21:00',
        phone: '13800138002',
        avgPrice: 18,
        rating: 4.6,
        ratingCount: 189,
        commentCount: 95,
        status: 'ACTIVE'
      },
      {
        floorId: floors[0].id,
        name: '鲜果时光',
        description: '新鲜水果，现榨果汁，健康饮品',
        images: ['https://picsum.photos/400/300?random=5'],
        category: '饮品',
        location: '1楼C区02号',
        businessHours: '08:00-22:00',
        phone: '13800138003',
        avgPrice: 12,
        rating: 4.9,
        ratingCount: 312,
        commentCount: 156,
        status: 'ACTIVE'
      }
    ]
  });

  logger.info('Data seeded successfully!');
}

async function startServer() {
  try {
    await prisma.$connect();
    logger.info('Connected to database');

    await seedData();

    app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
