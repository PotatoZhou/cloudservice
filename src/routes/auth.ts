import express from 'express';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import prisma from '../lib/prisma';
import { config } from '../config';
import { AppError } from '../middleware/errorHandler';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = express.Router();

router.post(
  '/login',
  [body('code').notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Invalid request', 400);
      }

      const { code, userInfo } = req.body;

      let openid = 'mock_openid_' + Date.now();

      let user = await prisma.user.findUnique({
        where: { openid }
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            openid,
            nickname: userInfo?.nickName || '微信用户',
            avatar: userInfo?.avatarUrl || ''
          }
        });
      }

      const token = jwt.sign(
        { userId: user.id },
        config.jwtSecret,
        { expiresIn: '30d' }
      );

      res.json({
        code: 0,
        message: 'success',
        data: {
          token,
          user: {
            id: user.id,
            openid: user.openid,
            nickname: user.nickname,
            avatar: user.avatar,
            role: user.role,
            createTime: user.createTime.toISOString(),
            updateTime: user.updateTime.toISOString()
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', authenticate, async (req: AuthRequest, res, next) => {
  try {
    res.json({
      code: 0,
      message: 'success',
      data: req.user
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/bind-admin',
  authenticate,
  [body('verifyCode').notEmpty()],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Invalid request', 400);
      }

      const { verifyCode } = req.body;

      if (verifyCode !== config.adminVerifyCode) {
        throw new AppError('Invalid verification code', 400);
      }

      const updatedUser = await prisma.user.update({
        where: { id: req.user!.id },
        data: { role: 'ADMIN' }
      });

      res.json({
        code: 0,
        message: 'success',
        data: {
          id: updatedUser.id,
          openid: updatedUser.openid,
          nickname: updatedUser.nickname,
          avatar: updatedUser.avatar,
          role: updatedUser.role,
          createTime: updatedUser.createTime.toISOString(),
          updateTime: updatedUser.updateTime.toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
