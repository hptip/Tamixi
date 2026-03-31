import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pkg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pkg;
const app = express();
const PORT = process.env.PORT || 3001;

// Database connection with retry logic
const createPool = () => {
  const config = {
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
  return new Pool(config);
};

let pool = createPool();

// Handle pool errors
pool.on('error', (err) => {
  console.error('Unexpected pool error:', err);
  pool = createPool();
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json());

// Serve static files from React build in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../dist')));
}

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'tamixi-secret-key-2024';

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token không được cung cấp' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token không hợp lệ' });
    }
    req.user = user;
    next();
  });
};

// Initialize database tables
const initDatabase = async () => {
  let retries = 5;
  while (retries > 0) {
    try {
      // Create tables
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(50) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          full_name VARCHAR(100) NOT NULL,
          role VARCHAR(20) DEFAULT 'manager',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS drivers (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          phone VARCHAR(20) NOT NULL,
          license_number VARCHAR(50) NOT NULL,
          vehicle_plate VARCHAR(20) NOT NULL,
          vehicle_type VARCHAR(50) NOT NULL,
          status VARCHAR(20) DEFAULT 'available',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS trips (
          id SERIAL PRIMARY KEY,
          driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
          customer_name VARCHAR(100) NOT NULL,
          customer_phone VARCHAR(20) NOT NULL,
          pickup_address TEXT NOT NULL,
          dropoff_address TEXT NOT NULL,
          distance DECIMAL(10,2) NOT NULL,
          fare DECIMAL(15,2) NOT NULL,
          start_time TIMESTAMP NOT NULL,
          end_time TIMESTAMP NOT NULL,
          status VARCHAR(20) DEFAULT 'scheduled',
          notes TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Create default admin user if not exists
      const adminCheck = await pool.query('SELECT * FROM users WHERE username = $1', ['admin']);
      if (adminCheck.rows.length === 0) {
        const hashedPassword = await bcrypt.hash('admin123', 10);
        await pool.query(
          'INSERT INTO users (username, password, full_name, role) VALUES ($1, $2, $3, $4)',
          ['admin', hashedPassword, 'Quản trị viên', 'admin']
        );
        console.log('✓ Default admin user created (admin/admin123)');
      }

      // Add sample drivers if none exist
      const driverCheck = await pool.query('SELECT COUNT(*) FROM drivers');
      if (parseInt(driverCheck.rows[0].count) === 0) {
        const sampleDrivers = [
          ['Nguyễn Văn An', '0901234567', 'B2-123456', '30A-12345', 'Toyota Vios', 'available'],
          ['Trần Minh Tuấn', '0912345678', 'B2-234567', '30B-23456', 'Honda City', 'available'],
          ['Lê Hoàng Nam', '0923456789', 'B2-345678', '30C-34567', 'Mazda 3', 'off'],
          ['Phạm Đức Hùng', '0934567890', 'B2-456789', '30D-45678', 'Hyundai Accent', 'available'],
          ['Võ Thanh Bình', '0945678901', 'B2-567890', '30E-56789', 'Kia Cerato', 'busy'],
        ];

        for (const driver of sampleDrivers) {
          await pool.query(
            `INSERT INTO drivers (name, phone, license_number, vehicle_plate, vehicle_type, status)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            driver
          );
        }
        console.log('✓ Sample drivers created');
      }

      console.log('✓ Database initialized successfully');
      return;
    } catch (error) {
      console.error(`Database initialization attempt failed (${retries} retries left):`, error.message);
      retries--;
      if (retries === 0) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
};

// ==================== AUTH ROUTES ====================

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' });
    }

    const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Tên đăng nhập không tồn tại' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Mật khẩu không đúng' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Verify token
app.get('/api/auth/verify', authenticateToken, (req, res) => {
  res.json({ valid: true, user: req.user });
});

// ==================== DRIVER ROUTES ====================

// Get all drivers
app.get('/api/drivers', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM drivers ORDER BY created_at DESC');
    res.json(result.rows.map(row => ({
      id: row.id.toString(),
      name: row.name,
      phone: row.phone,
      licenseNumber: row.license_number,
      vehiclePlate: row.vehicle_plate,
      vehicleType: row.vehicle_type,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })));
  } catch (error) {
    console.error('Get drivers error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Get single driver
app.get('/api/drivers/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM drivers WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy tài xế' });
    }

    const row = result.rows[0];
    res.json({
      id: row.id.toString(),
      name: row.name,
      phone: row.phone,
      licenseNumber: row.license_number,
      vehiclePlate: row.vehicle_plate,
      vehicleType: row.vehicle_type,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Get driver error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Create driver
app.post('/api/drivers', authenticateToken, async (req, res) => {
  try {
    const { name, phone, licenseNumber, vehiclePlate, vehicleType, status } = req.body;
    
    // Validation
    if (!name?.trim() || !phone?.trim() || !licenseNumber?.trim() || !vehiclePlate?.trim() || !vehicleType?.trim()) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin' });
    }

    const result = await pool.query(
      `INSERT INTO drivers (name, phone, license_number, vehicle_plate, vehicle_type, status)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name.trim(), phone.trim(), licenseNumber.trim(), vehiclePlate.trim(), vehicleType.trim(), status || 'available']
    );

    const row = result.rows[0];
    res.status(201).json({
      id: row.id.toString(),
      name: row.name,
      phone: row.phone,
      licenseNumber: row.license_number,
      vehiclePlate: row.vehicle_plate,
      vehicleType: row.vehicle_type,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Create driver error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Update driver
app.put('/api/drivers/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, licenseNumber, vehiclePlate, vehicleType, status } = req.body;
    
    // Validation
    if (!name?.trim() || !phone?.trim() || !licenseNumber?.trim() || !vehiclePlate?.trim() || !vehicleType?.trim()) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin' });
    }

    const result = await pool.query(
      `UPDATE drivers SET name = $1, phone = $2, license_number = $3, 
       vehicle_plate = $4, vehicle_type = $5, status = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 RETURNING *`,
      [name.trim(), phone.trim(), licenseNumber.trim(), vehiclePlate.trim(), vehicleType.trim(), status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy tài xế' });
    }

    const row = result.rows[0];
    res.json({
      id: row.id.toString(),
      name: row.name,
      phone: row.phone,
      licenseNumber: row.license_number,
      vehiclePlate: row.vehicle_plate,
      vehicleType: row.vehicle_type,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Update driver error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Delete driver (CR13: Check related trips)
app.delete('/api/drivers/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    // CR13: Check for any trips (not just active)
    const tripsCheck = await pool.query(
      `SELECT COUNT(*) FROM trips WHERE driver_id = $1`,
      [id]
    );
    
    if (parseInt(tripsCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        code: 'CR13',
        error: 'Không thể xóa tài xế vì còn tồn tại chuyến đi liên quan'
      });
    }

    const result = await pool.query('DELETE FROM drivers WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy tài xế' });
    }

    res.json({ message: 'Đã xóa tài xế thành công' });
  } catch (error) {
    console.error('Delete driver error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// ==================== TRIP VALIDATION ====================

const BUFFER_MINUTES = 15;
const FARE_PER_KM = 12000;

const validateTrip = async (tripData, existingTripId = null, isEditing = false) => {
  const errors = [];
  const now = new Date();

  // CR12: Required fields
  if (!tripData.driverId) errors.push({ code: 'CR12', message: 'Vui lòng chọn tài xế' });
  if (!tripData.customerName?.trim()) errors.push({ code: 'CR12', message: 'Vui lòng nhập tên khách hàng' });
  if (!tripData.customerPhone?.trim()) errors.push({ code: 'CR12', message: 'Vui lòng nhập số điện thoại' });
  if (!tripData.pickupAddress?.trim()) errors.push({ code: 'CR12', message: 'Vui lòng nhập điểm đón' });
  if (!tripData.dropoffAddress?.trim()) errors.push({ code: 'CR12', message: 'Vui lòng nhập điểm trả' });
  if (!tripData.startTime) errors.push({ code: 'CR12', message: 'Vui lòng nhập thời gian bắt đầu' });
  if (!tripData.endTime) errors.push({ code: 'CR12', message: 'Vui lòng nhập thời gian kết thúc' });
  if (!tripData.distance || parseFloat(tripData.distance) <= 0) {
    errors.push({ code: 'CR12', message: 'Vui lòng nhập quãng đường hợp lệ (> 0 km)' });
  }

  if (errors.length > 0) return errors;

  const startTime = new Date(tripData.startTime);
  const endTime = new Date(tripData.endTime);

  // CR9: End time > Start time
  if (endTime <= startTime) {
    errors.push({ code: 'CR9', message: 'Thời gian kết thúc phải lớn hơn thời gian bắt đầu' });
  }

  // CR10: Different pickup and dropoff
  if (tripData.pickupAddress.trim().toLowerCase() === tripData.dropoffAddress.trim().toLowerCase()) {
    errors.push({ code: 'CR10', message: 'Điểm đón và điểm trả không được trùng nhau' });
  }

  // Get existing trip if editing
  let existingTrip = null;
  if (existingTripId) {
    const result = await pool.query('SELECT * FROM trips WHERE id = $1', [existingTripId]);
    existingTrip = result.rows[0];
  }

  // CR8: No past start time (except completed trips when editing)
  const isCompletedTrip = existingTrip?.status === 'completed';
  if (!isCompletedTrip) {
    if (startTime < now && !isEditing) {
      errors.push({ code: 'CR8', message: 'Không được tạo chuyến có thời gian bắt đầu trong quá khứ' });
    }
    if (startTime < now && isEditing && existingTrip && new Date(existingTrip.start_time).getTime() !== startTime.getTime()) {
      errors.push({ code: 'CR8', message: 'Không được sửa thời gian bắt đầu sang quá khứ' });
    }
  }

  // Check driver exists and status
  const driverResult = await pool.query('SELECT * FROM drivers WHERE id = $1', [tripData.driverId]);
  if (driverResult.rows.length === 0) {
    errors.push({ code: 'CR12', message: 'Tài xế không tồn tại' });
    return errors;
  }

  const driver = driverResult.rows[0];

  // CR5: Driver must not be off
  if (driver.status === 'off') {
    errors.push({ code: 'CR5', message: 'Không được phân công chuyến cho tài xế đang nghỉ' });
  }

  // CR7: Must have available drivers (only for new trips)
  if (!isEditing) {
    const availableResult = await pool.query(
      `SELECT COUNT(*) FROM drivers WHERE status != 'off'`
    );
    if (parseInt(availableResult.rows[0].count) === 0) {
      errors.push({ code: 'CR7', message: 'Không có tài xế sẵn sàng để nhận chuyến' });
    }
  }

  // CR1, CR2, CR4, CR16: Check overlapping trips with buffer
  let query = `
    SELECT * FROM trips 
    WHERE driver_id = $1 
    AND status NOT IN ('cancelled')
  `;
  const params = [tripData.driverId];
  
  // CR4: Exclude current trip when editing (except if it's completed - don't count completed trips for conflict)
  if (existingTripId) {
    query += ` AND id != $2`;
    params.push(existingTripId);
  }

  const driverTrips = await pool.query(query, params);

  for (const trip of driverTrips.rows) {
    // CR4: Skip completed trips when checking conflicts
    if (trip.status === 'completed') continue;

    const tripStart = new Date(trip.start_time);
    const tripEnd = new Date(trip.end_time);
    
    // CR2 & CR16: Add buffer for checking (15 minutes)
    const bufferedNewStart = new Date(startTime.getTime() - BUFFER_MINUTES * 60 * 1000);
    const bufferedNewEnd = new Date(endTime.getTime() + BUFFER_MINUTES * 60 * 1000);

    // CR1: Check overlap with buffer
    if (bufferedNewStart < tripEnd && bufferedNewEnd > tripStart) {
      const formattedStart = tripStart.toLocaleString('vi-VN');
      errors.push({
        code: 'CR1',
        message: `Tài xế đã có chuyến khác trùng/chồng lấn thời gian (bắt đầu: ${formattedStart}). Cần tối thiểu 15 phút nghỉ giữa hai chuyến.`
      });
      break;
    }
  }

  return errors;
};

// ==================== TRIP ROUTES ====================

// Get all trips
app.get('/api/trips', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT t.*, d.name as driver_name 
      FROM trips t 
      LEFT JOIN drivers d ON t.driver_id = d.id 
      ORDER BY t.start_time DESC
    `);
    
    res.json(result.rows.map(row => ({
      id: row.id.toString(),
      driverId: row.driver_id?.toString() || null,
      driverName: row.driver_name || 'N/A',
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      pickupAddress: row.pickup_address,
      dropoffAddress: row.dropoff_address,
      distance: parseFloat(row.distance),
      fare: parseFloat(row.fare),
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })));
  } catch (error) {
    console.error('Get trips error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Get single trip
app.get('/api/trips/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT t.*, d.name as driver_name 
      FROM trips t 
      LEFT JOIN drivers d ON t.driver_id = d.id 
      WHERE t.id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến đi' });
    }

    const row = result.rows[0];
    res.json({
      id: row.id.toString(),
      driverId: row.driver_id?.toString() || null,
      driverName: row.driver_name || 'N/A',
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      pickupAddress: row.pickup_address,
      dropoffAddress: row.dropoff_address,
      distance: parseFloat(row.distance),
      fare: parseFloat(row.fare),
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Get trip error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Create trip
app.post('/api/trips', authenticateToken, async (req, res) => {
  try {
    const tripData = req.body;
    
    // Validate all CR rules
    const validationErrors = await validateTrip(tripData, null, false);
    if (validationErrors.length > 0) {
      return res.status(400).json({ errors: validationErrors });
    }

    const fare = parseFloat(tripData.distance) * FARE_PER_KM;
    
    const result = await pool.query(
      `INSERT INTO trips (driver_id, customer_name, customer_phone, pickup_address, dropoff_address, 
       distance, fare, start_time, end_time, status, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        tripData.driverId, 
        tripData.customerName.trim(), 
        tripData.customerPhone.trim(),
        tripData.pickupAddress.trim(), 
        tripData.dropoffAddress.trim(), 
        parseFloat(tripData.distance),
        fare, 
        tripData.startTime, 
        tripData.endTime, 
        'scheduled', 
        tripData.notes?.trim() || null
      ]
    );

    const row = result.rows[0];
    res.status(201).json({
      id: row.id.toString(),
      driverId: row.driver_id?.toString(),
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      pickupAddress: row.pickup_address,
      dropoffAddress: row.dropoff_address,
      distance: parseFloat(row.distance),
      fare: parseFloat(row.fare),
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Create trip error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Update trip
app.put('/api/trips/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const tripData = req.body;
    
    // Validate all CR rules
    const validationErrors = await validateTrip(tripData, id, true);
    if (validationErrors.length > 0) {
      return res.status(400).json({ errors: validationErrors });
    }

    const fare = parseFloat(tripData.distance) * FARE_PER_KM;
    
    const result = await pool.query(
      `UPDATE trips SET driver_id = $1, customer_name = $2, customer_phone = $3, 
       pickup_address = $4, dropoff_address = $5, distance = $6, fare = $7,
       start_time = $8, end_time = $9, status = $10, notes = $11, updated_at = CURRENT_TIMESTAMP
       WHERE id = $12 RETURNING *`,
      [
        tripData.driverId, 
        tripData.customerName.trim(), 
        tripData.customerPhone.trim(),
        tripData.pickupAddress.trim(), 
        tripData.dropoffAddress.trim(), 
        parseFloat(tripData.distance),
        fare, 
        tripData.startTime, 
        tripData.endTime, 
        tripData.status || 'scheduled',
        tripData.notes?.trim() || null, 
        id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến đi' });
    }

    const row = result.rows[0];
    res.json({
      id: row.id.toString(),
      driverId: row.driver_id?.toString(),
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      pickupAddress: row.pickup_address,
      dropoffAddress: row.dropoff_address,
      distance: parseFloat(row.distance),
      fare: parseFloat(row.fare),
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Update trip error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Delete trip (CR15: Cannot delete active trip)
app.delete('/api/trips/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if trip exists
    const tripCheck = await pool.query('SELECT * FROM trips WHERE id = $1', [id]);
    if (tripCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến đi' });
    }

    const trip = tripCheck.rows[0];
    const now = new Date();
    const startTime = new Date(trip.start_time);
    const endTime = new Date(trip.end_time);

    // CR15: Cannot delete trip in progress
    if (trip.status === 'in_progress') {
      return res.status(400).json({
        code: 'CR15',
        error: 'Không thể xóa chuyến đang được thực hiện'
      });
    }

    // CR15: Cannot delete if currently in time range and not completed/cancelled
    if (now >= startTime && now <= endTime && !['completed', 'cancelled'].includes(trip.status)) {
      return res.status(400).json({
        code: 'CR15',
        error: 'Không thể xóa chuyến đang trong thời gian hoạt động'
      });
    }

    await pool.query('DELETE FROM trips WHERE id = $1', [id]);
    res.json({ message: 'Đã xóa chuyến đi thành công' });
  } catch (error) {
    console.error('Delete trip error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Update trip status only
app.patch('/api/trips/:id/status', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['scheduled', 'in_progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ' });
    }

    const result = await pool.query(
      `UPDATE trips SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến đi' });
    }

    const row = result.rows[0];
    res.json({
      id: row.id.toString(),
      driverId: row.driver_id?.toString(),
      status: row.status,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error('Update trip status error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// ==================== REPORTS ROUTE ====================

app.get('/api/reports', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let dateFilter = '';
    const params = [];
    
    if (startDate && endDate) {
      dateFilter = `AND start_time >= $1 AND start_time <= $2`;
      params.push(startDate, endDate);
    }

    // Get trips stats
    const tripsQuery = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled,
        COUNT(*) FILTER (WHERE status = 'scheduled') as scheduled,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN fare ELSE 0 END), 0) as total_revenue,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN distance ELSE 0 END), 0) as total_distance
      FROM trips WHERE 1=1 ${dateFilter}
    `;
    const tripsResult = await pool.query(tripsQuery, params);

    // Revenue by driver
    let driverQuery = `
      SELECT 
        d.id, d.name, d.status as driver_status,
        COUNT(t.id) FILTER (WHERE t.status = 'completed') as trips,
        COALESCE(SUM(CASE WHEN t.status = 'completed' THEN t.fare ELSE 0 END), 0) as revenue,
        COALESCE(SUM(CASE WHEN t.status = 'completed' THEN t.distance ELSE 0 END), 0) as distance
      FROM drivers d
      LEFT JOIN trips t ON d.id = t.driver_id
    `;
    
    if (startDate && endDate) {
      driverQuery += ` AND t.start_time >= $1 AND t.start_time <= $2`;
    }
    
    driverQuery += ` GROUP BY d.id, d.name, d.status ORDER BY revenue DESC`;
    
    const driverRevenueResult = await pool.query(driverQuery, params);

    // Daily revenue (last 30 days)
    const dailyQuery = `
      SELECT 
        DATE(start_time) as date,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN fare ELSE 0 END), 0) as revenue,
        COUNT(*) FILTER (WHERE status = 'completed') as trips
      FROM trips 
      WHERE start_time >= NOW() - INTERVAL '30 days'
      GROUP BY DATE(start_time)
      ORDER BY date DESC
    `;
    const dailyResult = await pool.query(dailyQuery);

    const stats = tripsResult.rows[0];
    res.json({
      totalTrips: parseInt(stats.total),
      completedTrips: parseInt(stats.completed),
      cancelledTrips: parseInt(stats.cancelled),
      scheduledTrips: parseInt(stats.scheduled),
      inProgressTrips: parseInt(stats.in_progress),
      totalRevenue: parseFloat(stats.total_revenue),
      totalDistance: parseFloat(stats.total_distance),
      averageFare: parseInt(stats.completed) > 0 
        ? parseFloat(stats.total_revenue) / parseInt(stats.completed) 
        : 0,
      revenueByDriver: driverRevenueResult.rows.map(row => ({
        driverId: row.id.toString(),
        driverName: row.name,
        driverStatus: row.driver_status,
        trips: parseInt(row.trips),
        revenue: parseFloat(row.revenue),
        distance: parseFloat(row.distance)
      })),
      dailyRevenue: dailyResult.rows.map(row => ({
        date: row.date,
        revenue: parseFloat(row.revenue),
        trips: parseInt(row.trips)
      }))
    });
  } catch (error) {
    console.error('Reports error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// ==================== DASHBOARD STATS ====================

app.get('/api/dashboard', authenticateToken, async (req, res) => {
  try {
    // Driver stats
    const driverStats = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'available') as available,
        COUNT(*) FILTER (WHERE status = 'busy') as busy,
        COUNT(*) FILTER (WHERE status = 'off') as off_duty
      FROM drivers
    `);

    // Today's trips
    const todayTrips = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN fare ELSE 0 END), 0) as revenue
      FROM trips 
      WHERE DATE(start_time) = CURRENT_DATE
    `);

    // Upcoming trips
    const upcomingTrips = await pool.query(`
      SELECT t.*, d.name as driver_name 
      FROM trips t 
      LEFT JOIN drivers d ON t.driver_id = d.id 
      WHERE t.status = 'scheduled' AND t.start_time > NOW()
      ORDER BY t.start_time ASC
      LIMIT 5
    `);

    // Monthly revenue
    const monthlyRevenue = await pool.query(`
      SELECT COALESCE(SUM(fare), 0) as revenue
      FROM trips 
      WHERE status = 'completed' 
      AND DATE_TRUNC('month', start_time) = DATE_TRUNC('month', CURRENT_DATE)
    `);

    const ds = driverStats.rows[0];
    const ts = todayTrips.rows[0];
    
    res.json({
      drivers: {
        total: parseInt(ds.total),
        available: parseInt(ds.available),
        busy: parseInt(ds.busy),
        offDuty: parseInt(ds.off_duty)
      },
      today: {
        totalTrips: parseInt(ts.total),
        completedTrips: parseInt(ts.completed),
        revenue: parseFloat(ts.revenue)
      },
      monthlyRevenue: parseFloat(monthlyRevenue.rows[0].revenue),
      upcomingTrips: upcomingTrips.rows.map(row => ({
        id: row.id.toString(),
        driverId: row.driver_id?.toString(),
        driverName: row.driver_name || 'N/A',
        customerName: row.customer_name,
        pickupAddress: row.pickup_address,
        dropoffAddress: row.dropoff_address,
        startTime: row.start_time,
        status: row.status
      }))
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      database: 'connected'
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      error: error.message
    });
  }
});

// Serve React app for all other routes in production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'));
  });
}

// Start server
const startServer = async () => {
  try {
    await initDatabase();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 TaMixi Server running on port ${PORT}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
