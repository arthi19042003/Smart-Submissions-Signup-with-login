const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const Employer = require('../models/Employer');


const router = express.Router();


// List of personal/free email domains to block (adjustable)
const blockedDomains = [
'gmail.com',
'yahoo.com',
'hotmail.com',
'outlook.com',
'aol.com',
'icloud.com',
'protonmail.com'
];


function isPersonalEmail(email) {
const domain = email.split('@')[1]?.toLowerCase();
return blockedDomains.includes(domain);
}


// POST /api/employers/signup
router.post(
'/signup',
[
body('companyName').trim().notEmpty().withMessage('Company Name is required'),
body('hiringManagerFirstName').trim().notEmpty().withMessage("Hiring Manager's first name is required"),
body('hiringManagerLastName').trim().notEmpty().withMessage("Hiring Manager's last name is required"),
body('hiringManagerEmail').isEmail().withMessage('Valid email is required'),
body('hiringManagerPhone')
.trim()
.notEmpty()
.withMessage('Phone number is required')
.isLength({ min: 7 })
.withMessage('Phone seems too short'),
body('password')
.isLength({ min: 6 })
.withMessage('Password must be at least 6 characters'),
body('confirmPassword').custom((value, { req }) => {
if (value !== req.body.password) {
throw new Error('Confirm Password must match Password');
}
return true;
})
],
async (req, res) => {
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


// Block personal emails
if (isPersonalEmail(hiringManagerEmail)) {
return res.status(400).json({ message: 'Please use a company / work email (no personal webmail).' });
}

try {
// Check existing
const existing = await Employer.findOne({ hiringManagerEmail: hiringManagerEmail.toLowerCase() });
if (existing) {
return res.status(409).json({ message: 'An account with this email already exists' });
}


// Hash
const salt = await bcrypt.genSalt(10);
const hashed = await bcrypt.hash(password, salt);


const employer = new Employer({
companyName,
hiringManagerFirstName,
hiringManagerLastName,
hiringManagerEmail: hiringManagerEmail.toLowerCase(),
hiringManagerPhone,
password: hashed
});


await employer.save();


// Return minimal safe info
res.status(201).json({ message: 'Employer account created successfully' });
} catch (err) {
console.error(err);
res.status(500).json({ message: 'Server error' });
}
}
);


module.exports = router;