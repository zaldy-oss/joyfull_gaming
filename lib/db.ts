import mysql from 'mysql2/promise';

// Buat connection pool untuk MySQL
const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'joyfull_gaming',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Otomatis format string date
  dateStrings: true,
});

export default pool;
