import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';

// Routes
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import registrationRoutes from './routes/registrations.js';
import paymentRoutes from './routes/payments.js';
import judgeRoutes from './routes/judges.js';
import reportRoutes from './routes/reports.js';
import venueRoutes from './routes/venues.js';
import userRoutes from './routes/users.js';

// Middleware
import errorHandler from './middleware/errorHandler.js';

// __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// ─── Core Middleware ──────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(helmet({
  contentSecurityPolicy: false,  // Disabled so frontend can load CDN scripts (Tailwind, fonts)
  crossOriginEmbedderPolicy: false,
}));
app.use(cors());

// ─── Serve Frontend Static Files ──────────────────────────────────────────────
// The frontend folder is at ../frontend relative to backend/src/
const frontendPath = path.join(__dirname, '..', '..', 'frontend');
app.use(express.static(frontendPath));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/judges', judgeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/users', userRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'Event API running' }));

// ─── Catch-all: serve index.html for non-API routes ──────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'login.html'));
});

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 NESCON Server running on http://localhost:${PORT}`);
  console.log(`📁 Serving frontend from: ${frontendPath}\n`);
});
