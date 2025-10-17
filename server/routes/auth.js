// server/routes/auth.js

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const User = require('../models/User'); // Import User model
const Employer = require('../models/Employer');

// ---------------- User Registration ----------------
router.post(
  '/register',
  [
    body('email', 'Please include a valid email').isEmail(),
    body('password', 'Password must be at least 6 characters').isLength({ min: 6 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      let user = await User.findOne({ email });
      if (user) {
        return res.status(400).json({ message: 'User already exists' });
      }

      user = new User({ email, password });
      await user.save();

      const payload = { userId: user.id };

      jwt.sign(
        payload,
        process.env.JWT_SECRET,
        { expiresIn: '7d' },
        (err, token) => {
          if (err) throw err;
          res.status(201).json({
            token,
            user: {
              id: user.id,
              email: user.email,
              profile: user.profile,
            },
          });
        }
      );
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// ---------------- User Login ----------------
router.post(
  '/login',
  [
    body('email', 'Please include a valid email').isEmail(),
    body('password', 'Password is required').exists(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const payload = { userId: user.id };

      jwt.sign(
        payload,
        process.env.JWT_SECRET,
        { expiresIn: '7d' },
        (err, token) => {
          if (err) throw err;
          res.json({
            token,
            user: {
              id: user.id,
              email: user.email,
              profile: user.profile,
            },
          });
        }
      );
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: 'Server error' });
    }
  }
);


// ---------------- Employer Signup ----------------
router.post(
  '/employer/signup',
  [
    body('companyName').notEmpty().withMessage('Company Name is required'),
    body('hiringManagerFirstName').notEmpty().withMessage('First Name is required'),
    body('hiringManagerLastName').notEmpty().withMessage('Last Name is required'),
    body('hiringManagerEmail').isEmail().withMessage('Valid email is required'),
    body('hiringManagerPhone').notEmpty().withMessage('Phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const {
        companyName,
        hiringManagerFirstName,
        hiringManagerLastName,
        hiringManagerEmail,
        hiringManagerPhone,
        password
      } = req.body;

      // Check if employer already exists
      const existingEmployer = await Employer.findOne({ hiringManagerEmail });
      if (existingEmployer) {
        return res.status(400).json({ message: 'Employer already exists with this email' });
      }

      // Hash password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Create new employer
      const employer = new Employer({
        companyName,
        hiringManagerFirstName,
        hiringManagerLastName,
        hiringManagerEmail,
        hiringManagerPhone,
        password: hashedPassword
      });

      await employer.save();

      res.status(201).json({ message: 'Employer registered successfully' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// ---------------- Employer Login ----------------
router.post(
  '/employer/login',
  [
    body('hiringManagerEmail').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { hiringManagerEmail, password } = req.body;

      // Find employer
      const employer = await Employer.findOne({ hiringManagerEmail });
      if (!employer) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      // Compare password
      const isMatch = await bcrypt.compare(password, employer.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      // Create JWT token
      const token = jwt.sign(
        { employerId: employer._id },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        token,
        employer: {
          id: employer._id,
          companyName: employer.companyName,
          hiringManagerFirstName: employer.hiringManagerFirstName,
          hiringManagerLastName: employer.hiringManagerLastName,
          hiringManagerEmail: employer.hiringManagerEmail,
          hiringManagerPhone: employer.hiringManagerPhone
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

module.exports = router;