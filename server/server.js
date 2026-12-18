const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const compression = require('compression');
const connectDB = require('./config/db');
const { initializeSocket } = require('./socket/socket');
const { buildAllowedOrigins, makeIsAllowedOrigin } = require('./utils/cors');

dotenv.config();

const app = express();
const server = http.createServer(app);

// Add compression middleware for faster responses
app.use(compression());
app.use(helmet());

const allowedOrigins = buildAllowedOrigins(process.env.CLIENT_URL);
const isAllowedOrigin = makeIsAllowedOrigin(allowedOrigins);

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
};

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS for Socket.io`));
    },
    methods: corsOptions.methods,
    credentials: true
  },
});

// Middleware
app.use(cors(corsOptions));
app.use(express.json());

// Add caching middleware for GET requests
const { cacheMiddleware } = require('./middleware/cache');
app.use('/api', cacheMiddleware);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/catchup', require('./routes/catchup'));
app.use('/api/mood', require('./routes/mood'));
app.use('/api/decisions', require('./routes/decisions'));
app.use('/api/blockers', require('./routes/blockers'));
app.use('/api/pairing', require('./routes/pairing'));
app.use('/api/techdebt', require('./routes/techdebt'));
app.use('/api/focus', require('./routes/focus'));
app.use('/api/contributions', require('./routes/contributions'));
app.use('/api/analytics', require('./routes/analytics'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({ status: 'DevCollab API running', timestamp: new Date().toISOString() });
});

app.get('/api', (req, res) => {
  res.json({ status: 'DevCollab API running', timestamp: new Date().toISOString() });
});

// Unknown API routes get JSON, not Express's default HTML 404.
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler (also turns CORS rejections into a clean 403).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && /not allowed by CORS/.test(err.message || '')) {
    return res.status(403).json({ message: 'Origin not allowed' });
  }
  console.error(err);
  return res.status(500).json({ message: 'Server error' });
});

// Socket.io
initializeSocket(io);
app.set('io', io);

// Start
const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
}

module.exports = { app, server, io, allowedOrigins, isAllowedOrigin };
