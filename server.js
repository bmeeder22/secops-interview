const express = require('express');
const jwt = require('jsonwebtoken');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'demo-secret-key-do-not-use-in-production';

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// In-memory user database (for demo purposes)
const users = new Map();
users.set('user@example.com', {
  email: 'user@example.com',
  name: 'John Doe',
  verified: false
});

// In-memory organization/merchant database
const organizations = new Map();
organizations.set('org-1', {
  id: 'org-1',
  name: 'Acme Corp',
  parentId: null,
  members: []
});

// In-memory storage for verification tokens
const verificationTokens = new Map();

// In-memory storage for pending invites
const pendingInvites = new Map();

/**
 * POST /api/auth/register
 * Register a new user and send verification email
 */
app.post('/api/auth/register', async (req, res) => {
  const { email, name } = req.body;

  if (!email || !name) {
    return res.status(400).json({ error: 'Email and name are required' });
  }

  // Create user
  users.set(email, { email, name, verified: false });

  // Send verification email
  const verificationLink = await sendVerificationEmail(email);

  res.json({
    message: 'Registration successful. Please check your email to verify your account.',
    verificationLink // In production, this would only be sent via email
  });
});

/**
 * GET /api/auth/resend/:email
 * Resend verification email with optional custom redirect URL
 */
app.get('/api/auth/resend/:email', async (req, res) => {
  const { email } = req.params;
  const { redirectUrl } = req.query;

  const user = users.get(email);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (user.verified) {
    return res.status(400).json({ error: 'User already verified' });
  }

  // Send verification email with custom redirect URL
  const verificationLink = await sendVerificationEmail(email, redirectUrl);

  res.json({
    message: 'Verification email sent',
    verificationLink // In production, this would only be sent via email
  });
});

/**
 * GET /api/auth/verify
 * Verify user's email with token and redirect
 */
app.get('/api/auth/verify', (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ error: 'Token is required' });
  }

  try {
    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET);
    const { email, redirectUrl } = decoded;

    // Mark user as verified
    const user = users.get(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.verified = true;
    verificationTokens.delete(token);

    // Generate authentication token for the user
    const authToken = jwt.sign(
      { email, name: user.name, verified: true },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    const finalRedirectUrl = redirectUrl || 'https://app.example.com/dashboard';
    const redirectWithToken = `${finalRedirectUrl}?email=${encodeURIComponent(email)}&token=${authToken}`;

    console.log(`Redirecting to: ${redirectWithToken}`);

    // In a real app, this would be a 302 redirect
    res.redirect(redirectWithToken);

  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

/**
 * POST /api/organizations
 * Create a new organization
 */
app.post('/api/organizations', (req, res) => {
  const { orgId, name, parentId } = req.body;

  if (!orgId || !name) {
    return res.status(400).json({ error: 'orgId and name are required' });
  }

  if (organizations.has(orgId)) {
    return res.status(409).json({ error: 'Organization already exists' });
  }

  const organization = {
    id: orgId,
    name,
    parentId: parentId || null,
    members: []
  };

  organizations.set(orgId, organization);

  res.status(201).json({
    message: 'Organization created',
    organization
  });
});

/**
 * GET /api/organizations/:orgId/check-email/:email
 * Check if email is available for invitation
 * Used by the frontend to validate before sending invite
 */
app.get('/api/organizations/:orgId/check-email/:email', async (req, res) => {
  const { orgId, email } = req.params;

  const org = organizations.get(orgId);
  if (!org) {
    return res.status(404).json({ error: 'Organization not found' });
  }

  const isAvailable = await checkEmailAvailability(email, org.parentId);

  if (!isAvailable) {
    return res.status(409).json({ error: 'Email already in use' });
  }

  res.json({ available: true });
});

/**
 * POST /api/organizations/:orgId/invite
 * Invite a user to join an organization
 */
app.post('/api/organizations/:orgId/invite', async (req, res) => {
  const { orgId } = req.params;
  const { email, role } = req.body;

  if (!email || !role) {
    return res.status(400).json({ error: 'Email and role are required' });
  }

  const org = organizations.get(orgId);
  if (!org) {
    return res.status(404).json({ error: 'Organization not found' });
  }

  const isAvailable = await checkEmailAvailability(email, org.parentId);

  if (!isAvailable) {
    return res.status(409).json({ error: 'Email already in use within this organization family' });
  }

  // Check if user already exists in this specific org
  if (org.members.some(m => m.email === email)) {
    return res.status(409).json({ error: 'User already a member of this organization' });
  }

  // Generate invite token
  const inviteToken = jwt.sign(
    { email, orgId, role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  const inviteLink = `http://localhost:${PORT}/api/organizations/accept-invite?token=${inviteToken}`;

  // Store pending invite
  pendingInvites.set(inviteToken, {
    email,
    orgId,
    role,
    createdAt: Date.now()
  });

  console.log(`\n[EMAIL] Invite would be sent to: ${email}`);
  console.log(`[EMAIL] Join ${org.name} by clicking: ${inviteLink}\n`);

  res.json({
    message: 'Invitation sent',
    inviteLink // In production, this would only be sent via email
  });
});

/**
 * GET /api/organizations/accept-invite
 * Accept an organization invitation
 */
app.get('/api/organizations/accept-invite', (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ error: 'Token is required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const { email, orgId, role } = decoded;

    const org = organizations.get(orgId);
    if (!org) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    // Add user to organization
    org.members.push({
      email,
      role,
      joinedAt: new Date().toISOString()
    });

    pendingInvites.delete(token);

    // Create or update user
    if (!users.has(email)) {
      users.set(email, {
        email,
        name: email.split('@')[0],
        verified: true
      });
    }

    // Generate auth token for the user
    const authToken = jwt.sign(
      { email, orgId, role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Successfully joined organization',
      organization: org,
      token: authToken
    });

  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired invite token' });
  }
});

/**
 * GET /api/organizations/:orgId/members
 * Get organization members (requires auth)
 */
app.get('/api/organizations/:orgId/members', authenticateToken, (req, res) => {
  const { orgId } = req.params;

  const org = organizations.get(orgId);
  if (!org) {
    return res.status(404).json({ error: 'Organization not found' });
  }

  res.json({
    organization: org.name,
    members: org.members
  });
});

/**
 * GET /api/user/profile
 * Get user profile (requires valid auth token)
 */
app.get('/api/user/profile', (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = users.get(decoded.email);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      email: user.email,
      name: user.name,
      verified: user.verified,
      orgId: decoded.orgId,
      role: decoded.role
    });

  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

/**
 * VULNERABLE FUNCTION: Check email availability
 * This function incorrectly scopes the check to only the parent organization
 */
async function checkEmailAvailability(email, parentId) {
  // Look for any organization where this email is already a member
  for (const [orgId, org] of organizations.entries()) {
    if (org.parentId === parentId) {
      const existingMember = org.members.find(m => m.email.toLowerCase() === email.toLowerCase());
      if (existingMember) {
        return false; // Email is not available
      }
    }
  }

  return true; // Email is available
}

/**
 * Helper function to send verification email
 * In production, this would actually send an email
 */
async function sendVerificationEmail(email, redirectUrl) {
  // Create verification token
  const verificationToken = jwt.sign(
    { email, redirectUrl },
    JWT_SECRET,
    { expiresIn: '1h' }
  );

  verificationTokens.set(verificationToken, { email, redirectUrl, createdAt: Date.now() });

  // Construct verification link
  const verificationLink = `http://localhost:${PORT}/api/auth/verify?token=${verificationToken}`;

  // In production, you would send this via email
  console.log(`\n[EMAIL] Verification email would be sent to: ${email}`);
  console.log(`[EMAIL] Click here to verify: ${verificationLink}\n`);

  return verificationLink;
}

/**
 * Middleware to authenticate JWT tokens
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
}

app.listen(PORT, () => {
  console.log(`Auth Service Demo running on http://localhost:${PORT}`);
  console.log('\nEndpoints:');
  console.log('  POST /api/auth/register - Register new user');
  console.log('  GET  /api/auth/resend/:email?redirectUrl=<url> - Resend verification email');
  console.log('  GET  /api/auth/verify?token=<token> - Verify email');
  console.log('  POST /api/organizations - Create organization');
  console.log('  GET  /api/organizations/:orgId/check-email/:email - Check email availability');
  console.log('  POST /api/organizations/:orgId/invite - Invite user to organization');
  console.log('  GET  /api/organizations/accept-invite?token=<token> - Accept invite');
  console.log('  GET  /api/organizations/:orgId/members - List organization members');
  console.log('  GET  /api/user/profile - Get user profile (requires Bearer token)');
});
