// API configuration
// For local testing, start the backend first:
// cd backend && npm install && npm start
// Then open the frontend using VS Code Live Server or any static server.

const LOCAL_API_BASE_URL = 'http://localhost:5000/api';

// Optional: set window.NAU_API_BASE_URL before loading this file if you deploy the backend.
// Example: window.NAU_API_BASE_URL = 'https://your-backend.onrender.com/api';
const API_BASE_URL = (window.NAU_API_BASE_URL || LOCAL_API_BASE_URL).replace(/\/$/, '');
