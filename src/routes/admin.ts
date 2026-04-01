import express from 'express';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = express.Router();

router.get('/statistics', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const [totalStalls, totalComments, stalls] = await Promise.all([
      prisma.stall.count(),
      prisma.comment.count({ where: { status: 'ACTIVE' } }),
      prisma.stall.findMany({
        orderBy: { commentCount: 'desc' },
        take: 5
      })
    ]);

    const avgRating = stalls.length > 0
      ? stalls.reduce((sum, s) => sum + s.rating, 0) / stalls.length
      : 0;

    const hotStalls = stalls.map(stall => ({
      ...stall,
      createTime: stall.createTime.toISOString(),
      updateTime: stall.updateTime.toISOString(),
      isFavorite: false
    }));

    res.json({
      code: 0,
      message: 'success',
      data: {
        totalStalls,
        totalComments,
        avgRating: Math.round(avgRating * 10) / 10,
        hotStalls
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
