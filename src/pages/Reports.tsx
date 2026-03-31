import { useState, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  Car,
  Users,
  Calendar,
  RefreshCw,
  Download,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import api from '../services/api';
import { ReportStats } from '../types';
import { cn } from '../utils/cn';

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value);
};

const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  });
};

export const Reports = () => {
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: '',
  });

  const fetchReports = async () => {
    setLoading(true);
    setError(null);

    const result = await api.getReports(dateRange.startDate, dateRange.endDate);

    if (result.error) {
      setError(result.error);
    } else {
      setStats(result.data);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleFilter = () => {
    fetchReports();
  };

  const handleExportCSV = () => {
    if (!stats) return;

    const headers = ['Tài xế', 'Số chuyến', 'Doanh thu (VND)', 'Quãng đường (km)'];
    const rows = stats.revenueByDriver.map((d) => [
      d.driverName,
      d.trips.toString(),
      d.revenue.toString(),
      d.distance.toString(),
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.join(',')),
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tamixi_report_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
          onClick={fetchReports}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (!stats) return null;

  const completionRate =
    stats.totalTrips > 0
      ? ((stats.completedTrips / stats.totalTrips) * 100).toFixed(1)
      : '0';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Báo cáo tài chính</h1>
          <p className="text-gray-500">Thống kê doanh thu và hiệu suất</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchReports}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" />
            Làm mới
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Download className="w-4 h-4" />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* Date Filter */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex flex-col sm:flex-row items-end gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Từ ngày
            </label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) =>
                setDateRange({ ...dateRange, startDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Đến ngày
            </label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) =>
                setDateRange({ ...dateRange, endDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button
            onClick={handleFilter}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Lọc
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-600" />
            </div>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-sm text-gray-500 mt-4">Tổng doanh thu</p>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {formatCurrency(stats.totalRevenue)}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Car className="w-6 h-6 text-blue-600" />
            </div>
            <span className="text-sm font-medium text-blue-600">
              {completionRate}%
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-4">Tổng chuyến</p>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {stats.totalTrips}
            <span className="text-sm text-green-500 ml-2">
              ({stats.completedTrips} hoàn thành)
            </span>
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
          </div>
          <p className="text-sm text-gray-500 mt-4">Giá trung bình/chuyến</p>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {formatCurrency(stats.averageFare)}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
          <p className="text-sm text-gray-500 mt-4">Tổng quãng đường</p>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {stats.totalDistance.toFixed(1)} km
          </p>
        </div>
      </div>

      {/* Trip Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Phân bố trạng thái chuyến
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span>Hoàn thành</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{stats.completedTrips}</span>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500"
                    style={{
                      width: `${
                        stats.totalTrips > 0
                          ? (stats.completedTrips / stats.totalTrips) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Đã lên lịch</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{stats.scheduledTrips}</span>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500"
                    style={{
                      width: `${
                        stats.totalTrips > 0
                          ? (stats.scheduledTrips / stats.totalTrips) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <span>Đang thực hiện</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{stats.inProgressTrips}</span>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-yellow-500"
                    style={{
                      width: `${
                        stats.totalTrips > 0
                          ? (stats.inProgressTrips / stats.totalTrips) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span>Đã hủy</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{stats.cancelledTrips}</span>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-500"
                    style={{
                      width: `${
                        stats.totalTrips > 0
                          ? (stats.cancelledTrips / stats.totalTrips) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Revenue Chart */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Doanh thu 7 ngày gần nhất
          </h2>
          {stats.dailyRevenue.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-500">
              <BarChart3 className="w-12 h-12 mb-2 opacity-50" />
              <p>Chưa có dữ liệu</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.dailyRevenue.slice(0, 7).map((day, index) => {
                const maxRevenue = Math.max(
                  ...stats.dailyRevenue.slice(0, 7).map((d) => d.revenue)
                );
                const percentage =
                  maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0;

                return (
                  <div key={index} className="flex items-center gap-3">
                    <span className="w-16 text-sm text-gray-500">
                      {formatDate(day.date)}
                    </span>
                    <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-end pr-2"
                        style={{ width: `${Math.max(percentage, 10)}%` }}
                      >
                        {percentage > 30 && (
                          <span className="text-xs text-white font-medium">
                            {day.trips} chuyến
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="w-28 text-sm text-right font-medium">
                      {formatCurrency(day.revenue)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Driver Performance Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            Hiệu suất tài xế
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tài xế
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Trạng thái
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Số chuyến
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quãng đường
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Doanh thu
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {stats.revenueByDriver.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    Chưa có dữ liệu tài xế
                  </td>
                </tr>
              ) : (
                stats.revenueByDriver.map((driver, index) => (
                  <tr key={driver.driverId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium text-blue-600">
                            {index + 1}
                          </span>
                        </div>
                        <span className="font-medium text-gray-900">
                          {driver.driverName}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={cn(
                          'px-2 py-1 text-xs rounded-full',
                          driver.driverStatus === 'available'
                            ? 'bg-green-100 text-green-700'
                            : driver.driverStatus === 'busy'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-gray-100 text-gray-700'
                        )}
                      >
                        {driver.driverStatus === 'available'
                          ? 'Sẵn sàng'
                          : driver.driverStatus === 'busy'
                          ? 'Đang bận'
                          : 'Nghỉ'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900">
                      {driver.trips}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900">
                      {driver.distance.toFixed(1)} km
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right font-semibold text-green-600">
                      {formatCurrency(driver.revenue)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {stats.revenueByDriver.length > 0 && (
              <tfoot className="bg-gray-50">
                <tr>
                  <td
                    colSpan={2}
                    className="px-6 py-3 text-sm font-semibold text-gray-900"
                  >
                    Tổng cộng
                  </td>
                  <td className="px-6 py-3 text-right font-semibold text-gray-900">
                    {stats.completedTrips}
                  </td>
                  <td className="px-6 py-3 text-right font-semibold text-gray-900">
                    {stats.totalDistance.toFixed(1)} km
                  </td>
                  <td className="px-6 py-3 text-right font-semibold text-green-600">
                    {formatCurrency(stats.totalRevenue)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
