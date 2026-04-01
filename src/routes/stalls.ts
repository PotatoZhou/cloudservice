import express from 'express';
import { body, query, validationResult } from 'express-validator';
import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = express.Router();

router.get(
  '/',
  authenticate,
  [
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 100 })
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Invalid request', 400);
      }

      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 10;
      const { floorId, category, sortBy, keyword } = req.query;

      const where: any = { status: 'ACTIVE' };
      if (floorId) where.floorId = floorId as string;
      if (category) where.category = category as string;
      if (keyword) {
        where.OR = [
          { name: { contains: keyword as string } },
          { description: { contains: keyword as string } }
        ];
      }

      let orderBy: any = { createTime: 'desc' };
      if (sortBy === 'rating') orderBy = { rating: 'desc' };
      if (sortBy === 'popularity') orderBy = { commentCount: 'desc' };

      const [stalls, total] = await Promise.all([
        prisma.stall.findMany({
          where,
          orderBy,
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        prisma.stall.count({ where })
      ]);

      const userFavorites = req.user
        ? await prisma.favorite.findMany({
            where: { userId: req.user.id },
            select: { stallId: true }
          })
        : [];
      const favoriteIds = new Set(userFavorites.map(f => f.stallId));

      const list = stalls.map(stall => ({
        ...stall,
        isFavorite: favoriteIds.has(stall.id),
        createTime: stall.createTime.toISOString(),
        updateTime: stall.updateTime.toISOString()
      }));

      res.json({
        code: 0,
        message: 'success',
        data: {
          list,
          total,
          page,
          pageSize,
          hasMore: page * pageSize < total
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const stall = await prisma.stall.findUnique({
      where: { id: req.params.id }
    });

    if (!stall) {
      throw new AppError('Stall not found', 404);
    }

    let isFavorite = false;
    if (req.user) {
      const favorite = await prisma.favorite.findUnique({
        where: {
          userId_stallId: {
            userId: req.user.id,
            stallId: req.params.id
          }
        }
      });
      isFavorite = !!favorite;
    }

    res.json({
      code: 0,
      message: 'success',
      data: {
        ...stall,
        isFavorite,
        createTime: stall.createTime.toISOString(),
        updateTime: stall.updateTime.toISOString()
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  requireAdmin,
  [body('name').notEmpty(), body('floorId').notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Invalid request', 400);
      }

      const stall = await prisma.stall.create({
        data: {
          floorId: req.body.floorId,
          name: req.body.name,
          description: req.body.description || '',
          images: req.body.images || [],
          category: req.body.category || '',
          location: req.body.location || '',
          businessHours: req.body.businessHours || '',
          phone: req.body.phone || '',
          avgPrice: req.body.avgPrice || 0
        }
      });

      res.json({
        code: 0,
        message: 'success',
        data: {
          ...stall,
          createTime: stall.createTime.toISOString(),
          updateTime: stall.updateTime.toISOString(),
          isFavorite: false
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  authenticate,
  requireAdmin,
  async (req, res, next) => {
    try {
      const stall = await prisma.stall.update({
        where: { id: req.params.id },
        data: req.body
      });

      res.json({
        code: 0,
        message: 'success',
        data: {
          ...stall,
          createTime: stall.createTime.toISOString(),
          updateTime: stall.updateTime.toISOString(),
          isFavorite: false
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  requireAdmin,
  async (req, res, next) => {
    try {
      await prisma.stall.delete({
        where: { id: req.params.id }
      });

      res.json({
        code: 0,
        message: 'success',
        data: true
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/toggle-favorite',
  authenticate,
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user!.id;
      const stallId = req.params.id;

      const existing = await prisma.favorite.findUnique({
        where: {
          userId_stallId: { userId, stallId }
        }
      });

      let isFavorite: boolean;
      if (existing) {
        await prisma.favorite.delete({
          where: { id: existing.id }
        });
        isFavorite = false;
      } else {
        await prisma.favorite.create({
          data: { userId, stallId }
        });
        isFavorite = true;
      }

      res.json({
        code: 0,
        message: 'success',
        data: isFavorite
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
