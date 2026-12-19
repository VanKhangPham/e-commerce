import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

// DATABASE_URL trỏ tới cổng không tồn tại: kiểm tra các nhánh không cần DB
const app = createApp();

describe('HTTP API (không cần database)', () => {
  it('health báo 503 khi không kết nối được DB', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
  }, 20_000);

  it('ẩn header x-powered-by và gắn X-Request-Id', async () => {
    const res = await request(app).get('/api/khong-ton-tai');
    expect(res.status).toBe(404);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('đăng nhập với body sai định dạng trả về 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'khong-phai-email' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('route quản trị yêu cầu đăng nhập', async () => {
    const res = await request(app).get('/api/admin/dashboard');
    expect(res.status).toBe(401);
  });

  it('token giả bị từ chối', async () => {
    const res = await request(app).get('/api/admin/dashboard').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });

  it('refresh không có cookie trả về 401', async () => {
    const res = await request(app).post('/api/auth/refresh').send({});
    expect(res.status).toBe(401);
  });

  it('body quá 1MB trả về 413', async () => {
    const res = await request(app)
      .post('/api/contact')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'x'.repeat(1_100_000) }));
    expect(res.status).toBe(413);
  });

  it('chặn origin CORS lạ', async () => {
    const res = await request(app).get('/api/khong-ton-tai').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });
});
