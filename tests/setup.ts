import { randomBytes } from 'node:crypto';

process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27018/riolabs_test?replicaSet=rs0';
process.env.CORS_ORIGINS = '';
process.env.PORT = '3000';
