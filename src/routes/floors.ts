import express from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const floors = await prisma.floor.findMany({
      include: {
        _count: {
          select: { stalls: true }
        }
      },
      orderBy: { name: 'asc' }
    });

    const result = floors.map(floor => ({
      id: floor.id,
      name: floor.name,
      description: floor.description,
      stallCount: floor._count.stalls,
      createTime: floor.createTime.toISOString(),
      updateTime: floor.updateTime.toISOString()
    }));

    res.json({
      code: 0,
      message: 'success',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

export default router;
