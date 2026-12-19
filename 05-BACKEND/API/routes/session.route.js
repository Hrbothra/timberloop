/**
 * Session Routes — Timberloop / Focus Forge Backend
 * 
 * POST /api/session/start
 * POST /api/session/complete
 * POST /api/session/fail
 * GET /api/session/active
 * GET /api/session/:id
 */

import express from 'express';
import { requireAuth } from '../Middleware/authMiddleware.js';
import Session from '../Models/session.model.js';

const router = express.Router();

// POST /api/session/start
router.post('/start', requireAuth, async (req, res) => {
  try {
    const { durationMinutes = 25 } = req.body;

    if (durationMinutes < 5 || durationMinutes > 120) {
      return res.status(400).json({
        error: 'Session duration must be between 5 and 120 minutes',
      });
    }

    const session = await Session.create({
      userId: req.user.userId,
      durationMinutes,
      status: 'running',
    });

    // Apply reward policy on completion later
    res.json({
      success: true,
      sessionId: session.id,
      status: session.status,
      startedAt: session.startedAt,
      message: 'Focus session started',
    });
  } catch (error) {
    console.error('Start session error:', error);
    res.status(500).json({
      error: 'Server error starting session',
    });
  }
});

// POST /api/session/complete
router.post('/complete', requireAuth, async (req, res) => {
  try {
    const { actualDurationMinutes } = req.body;

    if (!actualDurationMinutes) {
      return res.status(400).json({
        error: 'actualDurationMinutes is required',
      });
    }

    const session = await Session.complete({
      userId: req.user.userId,
      actualDurationMinutes,
    });

    if (!session) {
      return res.status(404).json({
        error: 'Session not found',
      });
    }

    res.json({
      success: true,
      session: {
        id: session.id,
        rewardXp: session.rewardXp,
        rewardCurrency: session.rewardCurrency,
        newBalanceXp: session.newBalanceXp,
        newBalanceCurrency: session.newBalanceCurrency,
      },
      message: 'Session completed, rewards applied',
    });
  } catch (error) {
    console.error('Complete session error:', error);
    res.status(500).json({
      error: 'Server error completing session',
    });
  }
});

// POST /api/session/fail
router.post('/fail', requireAuth, async (req, res) => {
  try {
    const { durationMinutes } = req.body;

    const session = await Session.fail({
      userId: req.user.userId,
      durationMinutes,
    });

    if (!session) {
      return res.status(404).json({
        error: 'Session not found',
      });
    }

    res.json({
      success: true,
      session: {
        id: session.id,
        reason: session.failReason,
      },
      message: 'Session marked as failed',
    });
  } catch (error) {
    console.error('Fail session error:', error);
    res.status(500).json({
      error: 'Server error marking session as failed',
    });
  }
});

// GET /api/session/active
router.get('/active', requireAuth, async (req, res) => {
  try {
    const session = await Session.getActive({
      userId: req.user.userId,
    });

    res.json({
      success: true,
      session: session || null,
    });
  } catch (error) {
    console.error('Get active session error:', error);
    res.status(500).json({
      error: 'Server error fetching active session',
    });
  }
});

// GET /api/session/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);

    if (!session) {
      return res.status(404).json({
        error: 'Session not found',
      });
    }

    // Check ownership
    if (session.userId !== req.user.userId) {
      return res.status(403).json({
        error: 'Not authorized to view this session',
      });
    }

    res.json({
      success: true,
      session,
    });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({
      error: 'Server error fetching session',
    });
  }
});

export default router;