require('dotenv').config();

const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  corsOrigin: process.env.CORS_ORIGIN, // để trống nếu giao diện chạy cùng địa chỉ với API
};

for (const key of ['databaseUrl', 'jwtSecret']) {
  if (!config[key]) {
    console.error(`Thiếu biến môi trường cho ${key}. Hãy tạo file .env từ .env.example`);
    process.exit(1);
  }
}

module.exports = config;
