import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  MapPin,
  Clock,
  User,
  Phone,
  Car,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Navigation,
  DollarSign,
} from 'lucide-react';
import api from '../services/api';
import { Trip, Driver, ValidationError } from '../types';
import { cn } from '../utils/cn';

const FARE_PER_KM = 12000;

const statusLabels: Record<string, string> = {
  scheduled: 'Đã lên lịch',
  in_progress: 'Đang thực hiện',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

const statusColors: Record<string, string> = {
  scheduled: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

interface TripFormData {
  driverId: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  distance: string;
  startTime: string;
  endTime: string;
  status: string;
  notes: string;
}

const initialFormData: TripFormData = {
  driverId: '',
  customerName: '',
  customerPhone: '',
  pickupAddress: '',
  dropoffAddress: '',
  distance: '',
  startTime: '',
  endTime: '',
  status: 'scheduled',
  notes: '',
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value);
};

const formatDateTime = (dateString: string): string => {
  return new Date(dateString).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getGoogleMapsUrl = (address: string): string => {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
};

const getGoogleMapsDirectionsUrl = (pickup: string, dropoff: string): string => {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(pickup)}&destination=${encodeURIComponent(dropoff)}`;
};

export const Trips = () => {
  const location = useLocation();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [formData, setFormData] = useState<TripFormData>(initialFormData);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    const [tripsResult, driversResult] = await Promise.all([
      api.getTrips(),
      api.getDrivers(),
    ]);

    if (tripsResult.data) setTrips(tripsResult.data);
    if (driversResult.data) setDrivers(driversResult.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();

    if (location.state?.action === 'create') {
      setShowModal(true);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const availableDrivers = drivers.filter((d) => d.status !== 'off');

  const filteredTrips = trips.filter((trip) => {
    const matchesSearch =
      trip.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.customerPhone.includes(searchTerm) ||
      trip.pickupAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.dropoffAddress.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || trip.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleOpenCreate = () => {
    setEditingTrip(null);
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    const startTime = now.toISOString().slice(0, 16);
    now.setHours(now.getHours() + 1);
    const endTime = now.toISOString().slice(0, 16);

    setFormData({
      ...initialFormData,
      startTime,
      endTime,
    });
    setErrors([]);
    setShowModal(true);
  };

  const handleOpenEdit = (trip: Trip) => {
    setEditingTrip(trip);
    setFormData({
      driverId: trip.driverId || '',
      customerName: trip.customerName,
      customerPhone: trip.customerPhone,
      pickupAddress: trip.pickupAddress,
      dropoffAddress: trip.dropoffAddress,
      distance: trip.distance.toString(),
      startTime: new Date(trip.startTime).toISOString().slice(0, 16),
      endTime: new Date(trip.endTime).toISOString().slice(0, 16),
      status: trip.status,
      notes: trip.notes || '',
    });
    setErrors([]);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTrip(null);
    setFormData(initialFormData);
    setErrors([]);
  };

  const calculateFare = (distance: string): number => {
    const km = parseFloat(distance) || 0;
    return km * FARE_PER_KM;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors([]);

    try {
      const tripData = {
        ...formData,
        distance: parseFloat(formData.distance) || 0,
        startTime: new Date(formData.startTime).toISOString(),
        endTime: new Date(formData.endTime).toISOString(),
      };

      let result;
      if (editingTrip) {
        result = await api.updateTrip(editingTrip.id, tripData);
      } else {
        result = await api.createTrip(tripData);
      }

      if (result.errors) {
        setErrors(result.errors);
      } else if (result.error) {
        setErrors([{ code: 'ERROR', message: result.error }]);
      } else {
        setSuccessMessage(
          editingTrip ? 'Cập nhật chuyến thành công!' : 'Tạo chuyến thành công!'
        );
        setTimeout(() => setSuccessMessage(null), 3000);
        handleCloseModal();
        fetchData();
      }
    } catch {
      setErrors([{ code: 'ERROR', message: 'Có lỗi xảy ra, vui lòng thử lại' }]);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (trip: Trip) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa chuyến đi này?`)) {
      return;
    }

    const result = await api.deleteTrip(trip.id);

    if (result.error) {
      setGlobalError(result.error);
      setTimeout(() => setGlobalError(null), 5000);
    } else {
      setSuccessMessage('Đã xóa chuyến đi thành công!');
      setTimeout(() => setSuccessMessage(null), 3000);
      fetchData();
    }
  };

  const handleStatusChange = async (trip: Trip, newStatus: string) => {
    const result = await api.updateTripStatus(trip.id, newStatus);

    if (result.error) {
      setGlobalError(result.error);
      setTimeout(() => setGlobalError(null), 5000);
    } else {
      fetchData();
    }
  };

  const getDriverName = (driverId: string | null): string => {
    if (!driverId) return 'N/A';
    const driver = drivers.find((d) => d.id === driverId);
    return driver?.name || 'N/A';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý chuyến đi</h1>
          <p className="text-gray-500">Tổng cộng: {trips.length} chuyến</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Tạo chuyến mới
        </button>
      </div>

      {/* Alerts */}
      {successMessage && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-500" />
          <p className="text-green-700">{successMessage}</p>
        </div>
      )}

      {globalError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500" />
          <p className="text-red-700">{globalError}</p>
        </div>
      )}

      {/* Info banner about fare calculation */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
        <DollarSign className="w-5 h-5 text-blue-500" />
        <p className="text-blue-700">
          Giá cước được tính tự động: <strong>12.000 VND × km</strong>
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, SĐT, địa chỉ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="scheduled">Đã lên lịch</option>
            <option value="in_progress">Đang thực hiện</option>
            <option value="completed">Hoàn thành</option>
            <option value="cancelled">Đã hủy</option>
          </select>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Trip List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-8 text-center">
          <Car className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">Không tìm thấy chuyến đi nào</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTrips.map((trip) => (
            <div
              key={trip.id}
              className="bg-white rounded-xl shadow-sm p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                {/* Main Info */}
                <div className="flex-1 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">
                          {trip.customerName}
                        </h3>
                        <span
                          className={cn(
                            'px-2 py-0.5 text-xs rounded-full',
                            statusColors[trip.status]
                          )}
                        >
                          {statusLabels[trip.status]}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
                        <Phone className="w-3 h-3" />
                        {trip.customerPhone}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-green-600">
                        {formatCurrency(trip.fare)}
                      </p>
                      <p className="text-sm text-gray-500">{trip.distance} km</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-400">Điểm đón</p>
                        <a
                          href={getGoogleMapsUrl(trip.pickupAddress)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-gray-700 hover:text-blue-600 hover:underline flex items-center gap-1"
                        >
                          {trip.pickupAddress}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-400">Điểm trả</p>
                        <a
                          href={getGoogleMapsUrl(trip.dropoffAddress)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-gray-700 hover:text-blue-600 hover:underline flex items-center gap-1"
                        >
                          {trip.dropoffAddress}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <User className="w-4 h-4 text-gray-400" />
                      <span>{getDriverName(trip.driverId)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span>{formatDateTime(trip.startTime)}</span>
                    </div>
                    <a
                      href={getGoogleMapsDirectionsUrl(
                        trip.pickupAddress,
                        trip.dropoffAddress
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-blue-600 hover:text-blue-700"
                    >
                      <Navigation className="w-4 h-4" />
                      Xem đường đi
                    </a>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex lg:flex-col items-center gap-2">
                  {trip.status === 'scheduled' && (
                    <button
                      onClick={() => handleStatusChange(trip, 'in_progress')}
                      className="px-3 py-1.5 bg-yellow-100 text-yellow-700 rounded-lg text-sm hover:bg-yellow-200"
                    >
                      Bắt đầu
                    </button>
                  )}
                  {trip.status === 'in_progress' && (
                    <button
                      onClick={() => handleStatusChange(trip, 'completed')}
                      className="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm hover:bg-green-200"
                    >
                      Hoàn thành
                    </button>
                  )}
                  <button
                    onClick={() => handleOpenEdit(trip)}
                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Chỉnh sửa"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(trip)}
                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Xóa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white">
              <h2 className="text-lg font-semibold">
                {editingTrip ? 'Chỉnh sửa chuyến đi' : 'Tạo chuyến đi mới'}
              </h2>
              <button
                onClick={handleCloseModal}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              {errors.length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-1">
                  {errors.map((err, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      <p className="text-red-600 text-sm">
                        <span className="font-medium">[{err.code}]</span>{' '}
                        {err.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Driver selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tài xế <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.driverId}
                  onChange={(e) =>
                    setFormData({ ...formData, driverId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">-- Chọn tài xế --</option>
                  {availableDrivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.name} - {driver.vehiclePlate} ({driver.vehicleType})
                    </option>
                  ))}
                </select>
                {availableDrivers.length === 0 && (
                  <p className="text-sm text-red-500 mt-1">
                    Không có tài xế sẵn sàng (tất cả đang nghỉ)
                  </p>
                )}
              </div>

              {/* Customer info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tên khách hàng <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) =>
                      setFormData({ ...formData, customerName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Số điện thoại <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={formData.customerPhone}
                    onChange={(e) =>
                      setFormData({ ...formData, customerPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              {/* Addresses */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Điểm đón <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.pickupAddress}
                  onChange={(e) =>
                    setFormData({ ...formData, pickupAddress: e.target.value })
                  }
                  placeholder="VD: 123 Nguyễn Huệ, Quận 1, TP.HCM"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Điểm trả <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.dropoffAddress}
                  onChange={(e) =>
                    setFormData({ ...formData, dropoffAddress: e.target.value })
                  }
                  placeholder="VD: 456 Lê Lợi, Quận 3, TP.HCM"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Distance and calculated fare */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quãng đường (km) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={formData.distance}
                    onChange={(e) =>
                      setFormData({ ...formData, distance: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Giá cước (tự động tính)
                  </label>
                  <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-lg font-semibold text-green-600">
                    {formatCurrency(calculateFare(formData.distance))}
                  </div>
                </div>
              </div>

              {/* Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Thời gian bắt đầu <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={(e) =>
                      setFormData({ ...formData, startTime: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Thời gian kết thúc <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={(e) =>
                      setFormData({ ...formData, endTime: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              {/* Status (only for editing) */}
              {editingTrip && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Trạng thái
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="scheduled">Đã lên lịch</option>
                    <option value="in_progress">Đang thực hiện</option>
                    <option value="completed">Hoàn thành</option>
                    <option value="cancelled">Đã hủy</option>
                  </select>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ghi chú
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ghi chú thêm về chuyến đi..."
                />
              </div>

              {/* Validation rules info */}
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600">
                <p className="font-medium mb-1">Lưu ý:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Tối thiểu 15 phút nghỉ giữa hai chuyến của cùng tài xế</li>
                  <li>Không được tạo chuyến có thời gian bắt đầu trong quá khứ</li>
                  <li>Điểm đón và điểm trả phải khác nhau</li>
                </ul>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
                  {editingTrip ? 'Cập nhật' : 'Tạo chuyến'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
