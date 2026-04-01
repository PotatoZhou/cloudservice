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
      const { stallId, userId } = req.query;

      const where: any = { status: 'ACTIVE' };
      if (stallId) where.stallId = stallId as string;
      if (userId) where.userId = userId as string;

      const [comments, total] = await Promise.all([
        prisma.comment.findMany({
          where,
          orderBy: { createTime: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        prisma.comment.count({ where })
      ]);

      let likedCommentIds = new Set<string>();
      if (req.user) {
        const likes = await prisma.commentLike.findMany({
          where: { userId: req.user.id },
          select: { commentId: true }
        });
        likedCommentIds = new Set(likes.map(l => l.commentId));
      }

      const list = comments.map(comment => ({
        ...comment,
        isLiked: likedCommentIds.has(comment.id),
        isOwner: req.user ? comment.userId === req.user.id : false,
        createTime: comment.createTime.toISOString(),
        updateTime: comment.updateTime.toISOString()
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

router.post(
  '/',
  authenticate,
  [
    body('stallId').notEmpty(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('content').notEmpty()
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Invalid request', 400);
      }

      const user = req.user!;
      const { stallId, rating, content, images, isAnonymous } = req.body;

      const comment = await prisma.comment.create({
        data: {
          stallId,
          userId: user.id,
          userNickname: isAnonymous ? '匿名用户' : user.nickname,
          userAvatar: user.avatar,
          rating,
          content,
          images: images || [],
          isAnonymous: isAnonymous || false
        }
      });

      const stallComments = await prisma.comment.findMany({
        where: { stallId, status: 'ACTIVE' }
      });
      const totalRating = stallComments.reduce((sum, c) => sum + c.rating, 0);
      const avgRating = stallComments.length > 0 ? totalRating / stallComments.length : 0;

      await prisma.stall.update({
        where: { id: stallId },
        data: {
          rating: avgRating,
          ratingCount: stallComments.length,
          commentCount: stallComments.length
        }
      });

      res.json({
        code: 0,
        message: 'success',
        data: {
          ...comment,
          isLiked: false,
          isOwner: true,
          createTime: comment.createTime.toISOString(),
          updateTime: comment.updateTime.toISOString()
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
  async (req: AuthRequest, res, next) => {
    try {
      const comment = await prisma.comment.findUnique({
        where: { id: req.params.id }
      });

      if (!comment) {
        throw new AppError('Comment not found', 404);
      }

      if (comment.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
        throw new AppError('Forbidden', 403);
      }

      await prisma.comment.update({
        where: { id: req.params.id },
        data: { status: 'DELETED' }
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
  '/:id/toggle-like',
  authenticate,
  async (req: AuthRequest, res, next) => {
    try {
      const userId = req.user!.id;
      const commentId = req.params.id;

      const existing = await prisma.commentLike.findUnique({
        where: {
          userId_commentId: { userId, commentId }
        }
      });

      let isLiked: boolean;
      let likeCount: number;

      if (existing) {
        await prisma.commentLike.delete({
          where: { id: existing.id }
        });
        isLiked = false;
        likeCount = await prisma.commentLike.count({ where: { commentId } });
        await prisma.comment.update({
          where: { id: commentId },
          data: { likeCount }
        });
      } else {
        await prisma.commentLike.create({
          data: { userId, commentId }
        });
        isLiked = true;
        likeCount = await prisma.commentLike.count({ where: { commentId } });
        await prisma.comment.update({
          where: { id: commentId },
          data: { likeCount }
        });
      }

      res.json({
        code: 0,
        message: 'success',
        data: { isLiked, likeCount }
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
