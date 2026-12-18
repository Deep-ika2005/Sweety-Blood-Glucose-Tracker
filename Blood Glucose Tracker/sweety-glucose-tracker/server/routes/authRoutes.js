import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/authController.js';
import { handleValidationErrors } from '../middleware/validate.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

const registerRules = [
  body('name')
    .exists({ values: 'falsy' }).withMessage('Name is required')
    .bail()
    .isString().withMessage('Name must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .exists({ values: 'falsy' }).withMessage('Email is required')
    .bail()
    .isString().withMessage('Email must be text')
    .bail()
    .trim()
    .isEmail().withMessage('Please enter a valid email address')
    .bail()
    .isLength({ max: 255 }).withMessage('Email must be at most 255 characters'),
  body('password')
    .exists({ values: 'falsy' }).withMessage('Password is required')
    .bail()
    .isString().withMessage('Password must be text')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters'),
];

const loginRules = [
  body('email')
    .exists({ values: 'falsy' }).withMessage('Email is required')
    .bail()
    .isString().withMessage('Email must be text')
    .bail()
    .trim()
    .isEmail().withMessage('Please enter a valid email address'),
  body('password')
    .exists({ values: 'falsy' }).withMessage('Password is required')
    .bail()
    .isString().withMessage('Password must be text'),
];

router.post('/register', registerRules, handleValidationErrors, register);
router.post('/login', loginRules, handleValidationErrors, login);
router.get('/me', requireAuth, me);

export default router;
