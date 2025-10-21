const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const mysql = require('mysql2');
const cors = require('cors');
const multer = require('multer');

// Initialize the app
const app = express();

// MySQL database connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',  // XAMPP default password
  database: 'university_network_db'
});


// Connect to MySQL
db.connect((err) => {
  if (err) {
    console.error('Error connecting to MySQL:', err);
    return;
  }
  console.log('Connected to MySQL database');
});

// Middleware for parsing JSON request bodies
app.use(bodyParser.json());

// CORS middleware
app.use(cors({
  origin: 'http://localhost:3000',  // Allow requests from your React app's URL
  methods: ['GET', 'POST', 'DELETE'],  // Allow GET, POST, DELETE requests
  credentials: true  // Allow credentials (such as cookies)
}));

// Step 2: Set up storage engine for Multer
const storage = multer.diskStorage({
  destination: './uploads/profile_pictures',  // Folder to save uploaded pictures
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);  // Use a unique file name (timestamp + original name)
  },
});
app.post('/update-profile', (req, res) => {
  upload(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: 'File upload failed' });
    }

    const { username, bio, hobbies, city } = req.body;
    const profilePictureUrl = req.file ? `/uploads/profile_pictures/${req.file.filename}` : null;

    // Update profile in the database
    const query = `UPDATE students SET bio = ?, hobbies = ?, city = ?, profile_picture = ? WHERE username = ?`;
    db.query(query, [bio, hobbies, city, profilePictureUrl, username], (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      return res.status(200).json({ success: true, message: 'Profile updated successfully' });
    });
  });
});


// Step 3: Initialize upload middleware with limits
const upload = multer({
  storage: storage,
  limits: { fileSize: 1000000 },  // Limit size to 1MB
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  },
}).single('profilePicture');

// Step 4: Function to check file type (only images allowed)
function checkFileType(file, cb) {
  const filetypes = /jpeg|jpg|png|gif/;  // Allowed extensions
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());  // Check extension
  const mimetype = filetypes.test(file.mimetype);  // Check MIME type

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb('Error: Only images are allowed!');
  }
}

// Serve the uploaded profile pictures statically
app.use('/uploads', express.static('uploads'));

// Step 5: Route for profile picture upload
app.post('/upload-profile-picture', (req, res) => {
  upload(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err });
    } else {
      if (req.file === undefined) {
        res.status(400).json({ error: 'No file selected' });
      } else {
        const profilePictureUrl = `/uploads/profile_pictures/${req.file.filename}`;
        
        // Save the profile picture URL in the database
        const query = 'UPDATE students SET profile_picture = ? WHERE username = ?';
        db.query(query, [profilePictureUrl, req.body.username], (err, result) => {
          if (err) {
            res.status(500).json({ error: 'Database error' });
          } else {
            res.status(200).json({ success: true, profile_picture: profilePictureUrl });
          }
        });
      }
    }
  });
});

// New Route: Update user profile (bio, hobbies, city)
app.post('/update-profile', (req, res) => {
  const { username, bio, hobbies, city } = req.body;

  const query = 'UPDATE students SET bio = ?, hobbies = ?, city = ? WHERE username = ?';
  db.query(query, [bio, hobbies, city, username], (err, result) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Internal server error' });
    } else {
      // After successful update, fetch updated user info
      const fetchQuery = 'SELECT student_name, username, profile_picture, bio, hobbies, city FROM students WHERE username = ?';
      db.query(fetchQuery, [username], (fetchErr, fetchResult) => {
        if (fetchErr) {
          console.error('Error fetching updated user info:', fetchErr);
          res.status(500).json({ error: 'Database fetch error' });
        } else if (fetchResult.length > 0) {
          res.status(200).json({ success: true, user: fetchResult[0] });
        } else {
          res.status(404).json({ error: 'User not found' });
        }
      });
    }
  });
});

// Admin login route
app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  const query = 'SELECT * FROM admins WHERE username = ? AND password = ?';

  db.query(query, [username, password], (err, result) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    if (result.length > 0) {
      console.log('Admin login successful for user:', username);
      res.status(200).json({ success: true, admin: result[0] });
    } else {
      console.log('Invalid admin credentials for user:', username);
      res.status(401).json({ error: 'Invalid username or password' });
    }
  });
});

// Login route to authenticate users
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const query = 'SELECT * FROM students WHERE username = ? AND password = ?';

  db.query(query, [username, password], (err, result) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    if (result.length > 0) {
      console.log('Login successful for user:', username);
      res.status(200).json({ success: true, user: result[0] });
    } else {
      console.log('Invalid credentials for user:', username);
      res.status(401).json({ error: 'Invalid username or password' });
    }
  });
});

// Get user info
app.get('/user', (req, res) => {
  const query = 'SELECT student_name, username, profile_picture, bio, hobbies, city FROM students WHERE username = ?';
  const username = req.query.username;

  db.query(query, [username], (err, result) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    if (result.length > 0) {
      res.status(200).json({ success: true, user: result[0] });
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  });
});

// Get actualites (news feed) from friends
app.get('/actualite', (req, res) => {
  const { userId } = req.query;
  const query = `
    SELECT p.*, s.student_name, s.profile_picture 
    FROM posts p
    JOIN friends f ON f.friend_id = p.user_id
    JOIN students s ON s.id = p.user_id
    WHERE f.user_id = ?
  `;

  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error('Error fetching posts:', err);
      res.status(500).json({ error: 'Internal server error' });
    } else {
      res.status(200).json({ success: true, posts: results });
    }
  });
});

// Serve static files from the React app (after running `npm run build` in the client folder)
app.use(express.static(path.join(__dirname, '../client/build')));

// Serve the React app for any other routes (for React Router compatibility)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
});

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
