import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Car,
  TrendingUp,
  Calendar,
  Clock,
  MapPin,
  ArrowRight,
  RefreshCw,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { DashboardStats } from '../types';
import { cn } from '../utils/cn';

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value);
};

const formatTime = (dateString: string): string => {
  return new Date(dateString).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const Dashboard = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    
    const result = await api.getDashboard();
    
    if (result.error) {
      setError(result.error);
    } else {
      setStats(result.data);
    }
    
    setLoading(false);
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <AlertCircle className="w-16 h-16 text-red-500" />
        <p className="text-gray-600">{error}</p>
        <button
          onClick={fetchDashboard}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    {
      title: 'Tổng tài xế',
      value: stats.drivers.total,
      subValue: `${stats.drivers.available} sẵn sàng`,
      icon: Users,
      color: 'bg-blue-500',
      link: '/drivers',
    },
    {
      title: 'Chuyến hôm nay',
      value: stats.today.totalTrips,
      subValue: `${stats.today.completedTrips} hoàn thành`,
      icon: Car,
      color: 'bg-green-500',
      link: '/trips',
    },
    {
      title: 'Doanh thu hôm nay',
      value: formatCurrency(stats.today.revenue),
      subValue: 'VND',
      icon: TrendingUp,
      color: 'bg-yellow-500',
      link: '/reports',
      isLarge: true,
    },
    {
      title: 'Doanh thu tháng',
      value: formatCurrency(stats.monthlyRevenue),
      subValue: 'VND',
      icon: Calendar,
      color: 'bg-purple-500',
      link: '/reports',
      isLarge: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
          <p className="text-gray-500">Chào mừng bạn đến với TaMixi</p>
        </div>
        <button
          onClick={fetchDashboard}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <RefreshCw className="w-4 h-4" />
          Làm mới
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => (
          <Link
            key={index}
            to={card.link}
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div
                className={cn(
                  'w-12 h-12 rounded-lg flex items-center justify-center',
                  card.color
                )}
              >
                <card.icon className="w-6 h-6 text-white" />
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400" />
            </div>
            <div className="mt-4">
              <p className="text-sm text-gray-500">{card.title}</p>
              <p
                className={cn(
                  'font-bold text-gray-900 mt-1',
                  card.isLarge ? 'text-lg' : 'text-2xl'
                )}
              >
                {card.value}
              </p>
              <p className="text-sm text-gray-400">{card.subValue}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Driver Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Trạng thái tài xế
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-gray-700">Sẵn sàng</span>
              </div>
              <span className="font-semibold text-green-600">
                {stats.drivers.available}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <span className="text-gray-700">Đang bận</span>
              </div>
              <span className="font-semibold text-yellow-600">
                {stats.drivers.busy}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
                <span className="text-gray-700">Nghỉ</span>
              </div>
              <span className="font-semibold text-gray-600">
                {stats.drivers.offDuty}
              </span>
            </div>
          </div>
        </div>

        {/* Upcoming Trips */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Chuyến sắp tới
            </h2>
            <Link
              to="/trips"
              className="text-blue-600 hover:text-blue-700 text-sm font-medium"
            >
              Xem tất cả
            </Link>
          </div>
          {stats.upcomingTrips.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Không có chuyến sắp tới</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.upcomingTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="p-3 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">
                        {trip.customerName}
                      </p>
                      <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(trip.startTime)}
                      </div>
                    </div>
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                      {trip.driverName || 'N/A'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-start gap-2 text-sm text-gray-600">
                    <MapPin className="w-4 h-4 flex-shrink-0 text-green-500" />
                    <span className="truncate">{trip.pickupAddress}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Thao tác nhanh
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/trips"
            state={{ action: 'create' }}
            className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all"
          >
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Car className="w-5 h-5 text-blue-600" />
            </div>
            <span className="font-medium text-gray-700">Tạo chuyến mới</span>
          </Link>
          <Link
            to="/drivers"
            state={{ action: 'create' }}
            className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all"
          >
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <Users className="w-5 h-5 text-green-600" />
            </div>
            <span className="font-medium text-gray-700">Thêm tài xế</span>
          </Link>
          <Link
            to="/reports"
            className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-all"
          >
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-purple-600" />
            </div>
            <span className="font-medium text-gray-700">Xem báo cáo</span>
          </Link>
          <Link
            to="/trips"
            className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-yellow-500 hover:bg-yellow-50 transition-all"
          >
            <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="font-medium text-gray-700">Quản lý chuyến</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
