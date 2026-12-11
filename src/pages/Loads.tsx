import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useCompany } from '../context/CompanyContext';
import { useRememberedState } from '../hooks/useRememberedState';
import { alertOnce } from '../services/notifications';
import {
  Calendar, Plus, Search, Eye, Edit, Copy, ChevronLeft, ChevronRight,
  Download, X, MapPin, Truck, DollarSign, FileText, Users, Box, Clock, Check, Trash2
} from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../services/rbac';
import { Driver, LoadStatus, Load, StatusChangeInfo } from '../types';
import { buildLoadCopy } from '../services/loadCopy';
import { editRequiresReason } from '../services/loadReason';
import { PageType } from '../App';
import { formatDateOnly } from '../utils/dateOnly';
import { matchesDeliveryFilter, deliveryDateSortKey, isLateNotDelivered, pastDeliveryDispatchWarning } from '../services/loadSearch';
import { displayedDriverGross, getLoadRevenue, isTonuLoad, withDispatcherCommission } from '../services/businessLogic';
import { getAllowedLoadStatusOptions, tonuBillingMessage } from '../services/loadLifecycle';
import { calculateLoadProfit, estimateFleetMpg } from '../services/loadProfit';

// ============================================================================
// Helper Functions
// ============================================================================

const formatCurrency = (amount: number) => {
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (dateStr: string | undefined) => {
  if (!dateStr) return '-';
  return formatDateOnly(dateStr, { month: '2-digit', day: '2-digit', year: 'numeric' });
};

const getTruckLabel = (truck: { number?: string; truckNumber?: string; make?: string; model?: string }) => {
  const num = truck.number || truck.truckNumber || '';
  return num ? `${num} - ${truck.make || ''} ${truck.model || ''}`.trim() : `${truck.make || ''} ${truck.model || ''}`.trim() || 'Truck';
};

function driverGrossText(load: Load, driver?: Driver): string {
  const amount = displayedDriverGross(load, driver);
  return amount == null ? '—' : formatCurrency(amount);
}

// ============================================================================
// View Load Modal Component
// ============================================================================

interface ViewLoadModalProps {
  isOpen: boolean;
  onClose: () => void;
  load: Load | null;
  onEdit?: () => void;
  limitedRole?: boolean;
  driver?: Driver;
}

export const ViewLoadModal: React.FC<ViewLoadModalProps> = ({ isOpen, onClose, load, driver, onEdit, limitedRole = false }) => {
  if (!isOpen || !load) return null;

  const tonu = isTonuLoad(load);
  const rate = tonu && Number(load.tonuFee) > 0 ? load.tonuFee : load.rate;
  const total = getLoadRevenue(load);
  const getStatusColor = (status: LoadStatus) => {
    const colors: Record<LoadStatus, string> = {
      [LoadStatus.Available]: 'bg-slate-100 text-slate-700',
      [LoadStatus.Dispatched]: 'bg-yellow-100 text-yellow-700',
      [LoadStatus.InTransit]: 'bg-blue-100 text-blue-700',
      [LoadStatus.Delivered]: 'bg-green-100 text-green-700',
      [LoadStatus.Completed]: 'bg-purple-100 text-purple-700',
      [LoadStatus.Cancelled]: 'bg-red-100 text-red-700',
      [LoadStatus.TONU]: 'bg-orange-100 text-orange-700',
      [LoadStatus.DeliveredWithBOL]: 'bg-green-100 text-green-700',
      [LoadStatus.Invoiced]: 'bg-indigo-100 text-indigo-700',
      [LoadStatus.Paid]: 'bg-emerald-100 text-emerald-700',
    };
    return colors[status] || 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-900">Load #{load.loadNumber}</h2>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(load.status)}`}>
                {load.status.replace('_', ' ').toUpperCase()}
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              {load.originCity}, {load.originState} → {load.destCity}, {load.destState}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Route */}
            <div className="bg-slate-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <MapPin size={16} />
                Route
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">From:</span>
                  <span className="font-medium">{load.originCity}, {load.originState}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">To:</span>
                  <span className="font-medium">{load.destCity}, {load.destState}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Miles:</span>
                  <span className="font-medium">{load.miles.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {isTonuLoad(load) && !(Number(load.tonuFee) > 0) && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3 text-sm">TONU fee not entered: billing the rate until a fee is entered</div>
            )}

            {/* Schedule */}
            <div className="bg-slate-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Calendar size={16} />
                Schedule
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Pickup:</span>
                  <span className="font-medium">{formatDate(load.pickupDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Delivery:</span>
                  <span className="font-medium">{formatDate(load.deliveryDate)}</span>
                </div>
              </div>
            </div>

            {/* Financial */}
            {!limitedRole && (
              <div className="bg-slate-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <DollarSign size={16} />
                  Financial
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">{tonu ? 'TONU fee:' : 'Rate:'}</span>
                    <span className="font-medium text-green-600">{formatCurrency(rate)}</span>
                  </div>
                  {!tonu && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Rate/Mile:</span>
                      <span className="font-medium">{formatCurrency(load.miles > 0 ? load.rate / load.miles : 0)}</span>
                    </div>
                  )}
                  {total !== rate && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total:</span>
                      <span className="font-medium">{formatCurrency(total)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            {limitedRole && (
              <div className="bg-slate-50 rounded-lg p-4 text-sm">
                <span className="text-slate-600">Your pay: </span>
                <span className="font-medium">{driverGrossText(load, driver)}</span>
              </div>
            )}
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Assignment */}
            <div className="border border-slate-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Users size={16} />
                Assignment
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Driver:</span>
                  <span className="font-medium">{load.driverName || 'Unassigned'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Dispatcher:</span>
                  <span className="font-medium">{load.dispatcherName || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Truck:</span>
                  <span className="font-medium">{load.truckNumber || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Trailer:</span>
                  <span className="font-medium">{load.trailerNumber || '-'}</span>
                </div>
                {load.tripNumber && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Trip #:</span>
                    <span className="font-medium">{load.tripNumber}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Customer/Broker */}
            <div className="border border-slate-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Box size={16} />
                Customer/Broker
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Customer:</span>
                  <span className="font-medium">{load.customerName || load.brokerName || '-'}</span>
                </div>
                {load.brokerReference && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Reference:</span>
                    <span className="font-medium">{load.brokerReference}</span>
                  </div>
                )}
                {load.bolNumber && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">BOL #:</span>
                    <span className="font-medium">{load.bolNumber}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Accessorials */}
          {!limitedRole && !!(load.hasFSC || load.hasDetention || load.hasLumper || (load.totalAccessorials ?? 0) > 0) && (
            <div className="border border-slate-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Accessorials</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                {load.hasFSC && (
                  <div>
                    <span className="text-slate-600">FSC:</span>
                    <span className="font-medium ml-2">{formatCurrency(load.fscAmount || 0)}</span>
                  </div>
                )}
                {load.hasDetention && (
                  <div>
                    <span className="text-slate-600">Detention:</span>
                    <span className="font-medium ml-2">{formatCurrency(load.detentionAmount || 0)}</span>
                  </div>
                )}
                {load.hasLumper && (
                  <div>
                    <span className="text-slate-600">Lumper:</span>
                    <span className="font-medium ml-2">{formatCurrency(load.lumperAmount || 0)}</span>
                  </div>
                )}
                {load.totalAccessorials && (
                  <div>
                    <span className="text-slate-600">Total Accessorials:</span>
                    <span className="font-medium ml-2">{formatCurrency(load.totalAccessorials)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {load.notes && (
            <div className="border border-slate-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <FileText size={16} />
                Notes
              </h3>
              <p className="text-sm text-slate-600">{load.notes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-200 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
          >
            Close
          </button>
          {!limitedRole && onEdit && (
            <button
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Edit size={16} />
              Edit Load
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Edit Load Modal Component
// ============================================================================

interface EditLoadModalProps {
  isOpen: boolean;
  onClose: () => void;
  load: Load | null;
  onSave: (updates: Partial<Load>) => Promise<void>;
  onLinkToTrip: (loadId: string, tripId: string | null) => void;
}

const EditLoadModal: React.FC<EditLoadModalProps> = ({ isOpen, onClose, load, onSave, onLinkToTrip }) => {
  const { drivers, trucks, trailers, trips, employees } = useTMS();
  const { user: editUser } = useAuth();
  const dispatchers = employees.filter(e => e.employeeType === 'dispatcher' && e.status === 'active');

  const [formData, setFormData] = useState<Partial<Load>>({});
  const [saving, setSaving] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string>('');

  // Populate form when load changes
  React.useEffect(() => {
    if (load) {
      const truck = trucks.find(t => t.id === load.truckId);
      setFormData({
        loadNumber: load.loadNumber,
        status: load.status,
        driverId: load.driverId || '',
        driverName: load.driverName || '',
        truckId: load.truckId || '',
        truckNumber: load.truckNumber || truck?.number || truck?.truckNumber || '',
        trailerId: load.trailerId || '',
        trailerNumber: load.trailerNumber || '',
        dispatcherId: load.dispatcherId || '',
        dispatcherName: load.dispatcherName || '',
        originCity: load.originCity,
        originState: load.originState,
        destCity: load.destCity,
        destState: load.destState,
        pickupDate: load.pickupDate,
        deliveryDate: load.deliveryDate,
        rate: load.rate,
        ...(load.tonuFee != null ? { tonuFee: load.tonuFee, hasTONU: load.hasTONU ?? true } : {}),
        miles: load.miles,
        customerName: load.customerName || '',
        brokerName: load.brokerName || '',
        bolNumber: load.bolNumber || '',
        notes: load.notes || '',
      });
      setSelectedTripId(load.tripId || '');
    }
  }, [load, trucks]);

  const handleDriverChange = (driverId: string) => {
    const driver = drivers.find(d => d.id === driverId);
    setFormData(prev => ({
      ...prev,
      driverId,
      driverName: driver ? `${driver.firstName} ${driver.lastName}` : '',
    }));
  };

  const handleDispatcherChange = (dispatcherId: string) => {
    const dispatcher = dispatchers.find(d => d.id === dispatcherId);
    if (!dispatcher) {
      setFormData(prev => ({
        ...prev,
        dispatcherId: '',
        dispatcherName: '',
      }));
      return;
    }
    setFormData(prev => ({
      ...prev,
      ...withDispatcherCommission(prev, dispatcher),
    }));
  };

  const handleTruckChange = (truckId: string) => {
    const truck = trucks.find(t => t.id === truckId);
    setFormData(prev => ({
      ...prev,
      truckId,
      truckNumber: truck?.number || truck?.truckNumber || '',
    }));
  };

  const handleTrailerChange = (trailerId: string) => {
    const trailer = trailers.find(t => t.id === trailerId);
    setFormData(prev => ({
      ...prev,
      trailerId,
      trailerNumber: trailer?.trailerNumber || trailer?.number || '',
    }));
  };

  const handleTripChange = (tripId: string) => {
    setSelectedTripId(tripId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (String(formData.status) === 'tonu' && !(Number(formData.tonuFee) > 0)) {
      alert('Enter the TONU fee first');
      return;
    }

    // Handle trip linking/unlinking
    if (load) {
      const currentTripId = load.tripId || '';
      if (selectedTripId !== currentTripId) {
        // Trip selection changed - link or unlink
        onLinkToTrip(load.id, selectedTripId || null);
      }
    }

    // The parent closes this draft only after the write succeeds.
    setSaving(true);
    try {
      await onSave(formData);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !load) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Edit Load #{load.loadNumber}</h2>
            <p className="text-sm text-slate-600 mt-1">Update load details</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={formData.status || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as LoadStatus }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {getAllowedLoadStatusOptions(load.status, editUser?.role ?? 'unknown')
                  .filter(status => !tonuBillingMessage(load, status)).map(status => (
                  <option key={status} value={status}>
                    {status.replace(/_/g, ' ').toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Load Number</label>
              <input
                type="text"
                value={formData.loadNumber || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, loadNumber: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Assignment */}
          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Assignment</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Driver</label>
                <select
                  value={formData.driverId || ''}
                  onChange={(e) => handleDriverChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Driver</option>
                  {drivers.map(driver => (
                    <option key={driver.id} value={driver.id}>
                      {driver.firstName} {driver.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Dispatcher (Booked By)</label>
                <select
                  value={formData.dispatcherId || ''}
                  onChange={(e) => handleDispatcherChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">None (Self-Dispatched)</option>
                  {dispatchers.map(dispatcher => (
                    <option key={dispatcher.id} value={dispatcher.id}>
                      {dispatcher.firstName} {dispatcher.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Truck</label>
                <select
                  value={formData.truckId || ''}
                  onChange={(e) => handleTruckChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Truck</option>
                  {trucks.map(truck => (
                    <option key={truck.id} value={truck.id}>
                      {getTruckLabel(truck)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Trailer</label>
                <select
                  value={formData.trailerId || ''}
                  onChange={(e) => handleTrailerChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No Trailer</option>
                  {trailers.map(trailer => (
                    <option key={trailer.id} value={trailer.id}>
                      {trailer.trailerNumber || trailer.number} - {trailer.type}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Trip Linking */}
          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Trip Linking</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Link to Trip</label>
                <select
                  value={selectedTripId}
                  onChange={(e) => handleTripChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No Trip (Unlinked)</option>
                  {trips.map(trip => (
                    <option key={trip.id} value={trip.id}>
                      {trip.tripNumber} - {trip.fromCity}, {trip.fromState} → {trip.toCity}, {trip.toState} ({formatDate(trip.pickupDate)})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Linking to a trip will sync driver, equipment, and dates from the trip.
                </p>
              </div>
              {selectedTripId && (
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-sm text-blue-700 font-medium">Trip Info</p>
                  {(() => {
                    const trip = trips.find(t => t.id === selectedTripId);
                    if (!trip) return null;
                    return (
                      <div className="text-xs text-blue-600 mt-1 space-y-1">
                        <p>Trip #: {trip.tripNumber}</p>
                        <p>Driver: {trip.driverName || 'Unassigned'}</p>
                        <p>Pickup: {formatDate(trip.pickupDate)}</p>
                        <p>Delivery: {formatDate(trip.deliveryDate)}</p>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Route */}
          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Route</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Origin City</label>
                <input
                  type="text"
                  value={formData.originCity || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, originCity: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Origin State</label>
                <input
                  type="text"
                  value={formData.originState || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, originState: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  maxLength={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Dest City</label>
                <input
                  type="text"
                  value={formData.destCity || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, destCity: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Dest State</label>
                <input
                  type="text"
                  value={formData.destState || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, destState: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  maxLength={2}
                />
              </div>
            </div>
          </div>

          {/* Schedule & Financial */}
          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Schedule & Financial</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Pickup Date</label>
                <input
                  type="date"
                  value={formData.pickupDate || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, pickupDate: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Delivery Date</label>
                <input
                  type="date"
                  value={formData.deliveryDate || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, deliveryDate: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Rate</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                  <input
                    type="number"
                    value={formData.rate || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, rate: parseFloat(e.target.value) || 0 }))}
                    className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    step="0.01"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Miles</label>
                <input
                  type="number"
                  value={formData.miles || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, miles: parseInt(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {String(formData.status) === 'tonu' && (
                <div>
                  <label htmlFor="edit-load-tonu-fee" className="block text-sm font-medium text-slate-700 mb-1">TONU Fee *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                    <input
                      id="edit-load-tonu-fee"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.tonuFee || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, tonuFee: parseFloat(e.target.value) || 0, hasTONU: true }))}
                      className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">A TONU load bills only this fee plus detention and layover.</p>
                </div>
              )}
            </div>
          </div>

          {/* Customer & Documents */}
          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Customer & Documents</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Customer</label>
                <input
                  type="text"
                  value={formData.customerName || formData.brokerName || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value, brokerName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">BOL #</label>
                <input
                  type="text"
                  value={formData.bolNumber || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, bolNumber: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="border-t pt-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              value={formData.notes || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="border-t pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Check size={16} />
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// Main Loads Component
// ============================================================================

interface LoadsProps {
  onNavigate?: (page: PageType) => void;
}

const Loads: React.FC<LoadsProps> = ({ onNavigate }) => {
  const { loads, drivers, invoices, invoiceFeesByLoad, factoringCompanies, expenses, updateLoad, addLoad, linkLoadToTrip, deleteLoad } = useTMS();
  const { user } = useAuth();
  const limitedRole = user?.role === 'driver' || user?.role === 'viewer';
  // Buttons follow the database rules: admin and dispatcher add and edit loads,
  // only admin deletes. The accountant bills from Invoices, not from Edit Load.
  const canEditLoads = !limitedRole && !!user && hasPermission(user.role as never, 'loads', 'update');
  const canCreateLoads = !limitedRole && !!user && hasPermission(user.role as never, 'loads', 'create');
  const canDeleteLoads = !limitedRole && !!user && hasPermission(user.role as never, 'loads', 'delete');

  // State
  const [deliveryFilter, setDeliveryFilter] = useRememberedState<'future' | 'today' | 'past' | 'all'>('loads.delivery', 'today');
  const [alertLoadIds, setAlertLoadIds] = useState<string[] | null>(null);
  // Status filter opened from the Dashboard Load Status list.
  const [statusOnly, setStatusOnly] = useState<{ label: string; statuses: string[] } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useRememberedState('loads.perPage', 25);

  // "We factor every load" on: the profit shows the estimated factoring fee, as the P&L does.
  const companyForProfit = useCompany()?.companyProfile;
  const estimateFactoringPercent = companyForProfit?.factorAllLoads !== false ? (companyForProfit?.factoringFeePercent || 2.5) : 0;
  const driverById = useMemo(() => new Map(drivers.map(d => [d.id, d])), [drivers]);
  // Profit and rate per mile for each load, worked out once per data change.
  const profitByLoadId = useMemo(() => {
    if (limitedRole) return {} as Record<string, ReturnType<typeof calculateLoadProfit>>;
    const fuelExpenses = (expenses || []).filter(e => e.type === 'fuel');
    const fleetMpg = estimateFleetMpg(loads, fuelExpenses, l => driverById.get(l.driverId || '')?.type !== 'OwnerOperator');
    const out: Record<string, ReturnType<typeof calculateLoadProfit>> = {};
    for (const load of loads) {
      // A cancelled load earns nothing and costs nothing: no profit shown.
      if (String(load.status) === 'cancelled') continue;
      out[load.id] = calculateLoadProfit(load, { driver: driverById.get(load.driverId || ''), invoices, invoiceFeesByLoad, factoringCompanies, fuelExpenses, fleetMpg, estimateFactoringPercent });
    }
    return out;
  }, [limitedRole, loads, driverById, invoices, invoiceFeesByLoad, factoringCompanies, expenses, estimateFactoringPercent]);

  // Modal states
  const [viewingLoad, setViewingLoad] = useState<Load | null>(null);
  useEffect(() => {
    const id = sessionStorage.getItem('openLoadId');
    if (!id) return;
    sessionStorage.removeItem('openLoadId');
    const target = loads.find(l => l.id === id);
    if (target) setViewingLoad(target);
  }, [loads]);
  const [editingLoad, setEditingLoad] = useState<Load | null>(null);

  // Consume Dashboard alert / selected-load navigation keys
  useEffect(() => {
    try {
      const filterOverride = sessionStorage.getItem('loadsDeliveryFilter');
      if (filterOverride === 'all' || filterOverride === 'future' || filterOverride === 'today' || filterOverride === 'past') {
        setDeliveryFilter(filterOverride);
        sessionStorage.removeItem('loadsDeliveryFilter');
      }
      const rawStatus = sessionStorage.getItem('loadsStatusFilter');
      if (rawStatus) {
        sessionStorage.removeItem('loadsStatusFilter');
        const parsed = JSON.parse(rawStatus);
        if (parsed && Array.isArray(parsed.statuses)) {
          setStatusOnly({ label: String(parsed.label || ''), statuses: parsed.statuses.map(String) });
          setDeliveryFilter('all');
        }
      }
      const rawAlertIds = sessionStorage.getItem('alertLoadIds');
      if (rawAlertIds) {
        const ids = JSON.parse(rawAlertIds);
        if (Array.isArray(ids) && ids.length > 0) {
          setAlertLoadIds(ids.filter((id): id is string => typeof id === 'string'));
          setDeliveryFilter('all');
        }
        sessionStorage.removeItem('alertLoadIds');
      }
      const selectedId = sessionStorage.getItem('selectedLoadId');
      if (selectedId) {
        sessionStorage.removeItem('selectedLoadId');
        const load = loads.find(l => l.id === selectedId);
        if (load) {
          setDeliveryFilter('all');
          setViewingLoad(load);
        }
      }
    } catch {
      // ignore bad session values
    }
  }, [loads]);

  // Filter loads based on delivery date
  const filteredLoads = useMemo(() => {
    if (!loads || !Array.isArray(loads)) return [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const alertSet = alertLoadIds ? new Set(alertLoadIds) : null;

    return loads.filter(load => {
      if (!load) return false;

      if (alertSet && !alertSet.has(load.id)) return false;
      if (statusOnly && !statusOnly.statuses.includes(String(load.status))) return false;

      // Date filter
      if (!matchesDeliveryFilter(load.deliveryDate, deliveryFilter, today)) return false;

      // Search filter
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        const matchesSearch =
          load.loadNumber?.toLowerCase().includes(search) ||
          load.tripNumber?.toLowerCase().includes(search) ||
          load.driverName?.toLowerCase().includes(search) ||
          load.customerName?.toLowerCase().includes(search) ||
          load.brokerName?.toLowerCase().includes(search) ||
          load.originCity?.toLowerCase().includes(search) ||
          load.destCity?.toLowerCase().includes(search);
        if (!matchesSearch) return false;
      }

      return true;
    }).sort((a, b) => {
      // Sort by delivery date descending
      const dateA = deliveryDateSortKey(a.deliveryDate);
      const dateB = deliveryDateSortKey(b.deliveryDate);
      return dateB - dateA;
    });
  }, [loads, deliveryFilter, searchTerm, alertLoadIds, statusOnly]);

  // Pagination
  const totalPages = Math.ceil(filteredLoads.length / itemsPerPage);
  const paginatedLoads = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLoads.slice(start, start + itemsPerPage);
  }, [filteredLoads, currentPage, itemsPerPage]);

  // Handlers
  const handleViewLoad = useCallback((load: Load) => {
    setViewingLoad(load);
  }, []);

  const handleEditLoad = useCallback((load: Load) => {
    setEditingLoad(load);
  }, []);

  const handleCopyLoad = useCallback((load: Load) => {
    const newLoad = buildLoadCopy(load);
    addLoad(newLoad as never);
    alert(`Load copied as ${newLoad.loadNumber}`);
  }, [addLoad]);

  const handleUpdateLoad = useCallback(async (updates: Partial<Load>) => {
    if (editingLoad) {
      if (updates.status === LoadStatus.Dispatched && editingLoad.status !== LoadStatus.Dispatched) {
        const pastWarning = pastDeliveryDispatchWarning([updates.deliveryDate ?? editingLoad.deliveryDate]);
        if (pastWarning && !window.confirm(pastWarning)) return;
      }
      try {
        const reason = editRequiresReason(editingLoad, updates)
          ? window.prompt('Changes to a delivered load require a reason:') || ''
          : undefined;
        if (editRequiresReason(editingLoad, updates) && !reason.trim()) {
          alert('A reason is required to change a delivered load.');
          return;
        }
        await updateLoad(editingLoad.id, { ...updates, updatedAt: editingLoad.updatedAt }, reason || undefined);
        setEditingLoad(null);
      } catch (error) {
        alertOnce(error, error instanceof Error ? error.message : 'Failed to save load.');
      }
    }
  }, [editingLoad, updateLoad]);

  const handleDeleteLoad = useCallback(async (load: Load) => {
    if (load.invoiceId || load.settlementId || load.dispatcherSettlementId) {
      alert(
        `Cannot delete load ${load.loadNumber}: it is linked to an invoice or settlement. ` +
          `Delete or void those financial records first.`
      );
      return;
    }
    if (!window.confirm(`Delete load ${load.loadNumber}? This cannot be undone.`)) return;
    try {
      await deleteLoad(load.id, false);
    } catch (err) {
      alertOnce(err, err instanceof Error ? err.message : 'Failed to delete load.');
    }
  }, [deleteLoad]);

  const getStatusColor = (status: LoadStatus) => {
    const colors: Record<LoadStatus, string> = {
      [LoadStatus.Available]: 'text-slate-600',
      [LoadStatus.Dispatched]: 'text-yellow-600',
      [LoadStatus.InTransit]: 'text-blue-600',
      [LoadStatus.Delivered]: 'text-green-600',
      [LoadStatus.Completed]: 'text-purple-600',
      [LoadStatus.Cancelled]: 'text-red-600',
      [LoadStatus.TONU]: 'text-orange-600',
      [LoadStatus.DeliveredWithBOL]: 'text-green-600',
      [LoadStatus.Invoiced]: 'text-indigo-600',
      [LoadStatus.Paid]: 'text-emerald-600',
    };
    return colors[status] || 'text-slate-600';
  };

  return (
    <div className="space-y-6">
      {/* Header with Navigation Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Loads</h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate?.('LoadPlanner')}
            className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2"
          >
            <Calendar size={18} />
            Planned Loads
          </button>
          {canCreateLoads && <button
            onClick={() => onNavigate?.('LoadPlanner')}
            className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2"
          >
            <Plus size={18} />
            Add Planned Load
          </button>}
          {canCreateLoads && <button
            onClick={() => onNavigate?.('Trips')}
            className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2"
          >
            <Plus size={18} />
            Add Trip
          </button>}
        </div>
      </div>

      {statusOnly && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-900">
          <span>Showing only <strong>{statusOnly.label}</strong> loads (from the Dashboard): {filteredLoads.length}</span>
          <button type="button" onClick={() => { setStatusOnly(null); setCurrentPage(1); }} className="px-2 py-1 rounded border border-blue-300 bg-white hover:bg-blue-100">
            Show all statuses
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => { setDeliveryFilter('all'); setAlertLoadIds(null); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            deliveryFilter === 'all'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          All loads{alertLoadIds ? ` (alerts: ${alertLoadIds.length})` : ''}
        </button>
        <button
          onClick={() => { setDeliveryFilter('future'); setAlertLoadIds(null); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            deliveryFilter === 'future'
              ? 'bg-blue-600 text-white'
              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Loads delivered in the future
        </button>
        <button
          onClick={() => { setDeliveryFilter('today'); setAlertLoadIds(null); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            deliveryFilter === 'today'
              ? 'bg-yellow-500 text-white'
              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Loads delivered today
        </button>
        <button
          onClick={() => { setDeliveryFilter('past'); setAlertLoadIds(null); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            deliveryFilter === 'past'
              ? 'bg-slate-600 text-white'
              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Loads delivered in the past
        </button>
      </div>

      {/* Pagination Info & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span>
            {(currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, filteredLoads.length)} of {filteredLoads.length}
          </span>
          <span>with</span>
          <select
            value={itemsPerPage}
            onChange={(e) => { setItemsPerPage(parseInt(e.target.value)); setCurrentPage(1); }}
            className="px-2 py-1 border border-slate-300 rounded text-sm"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>per page</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1 border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          {Array.from({ length: Math.min(totalPages, 4) }, (_, i) => i + 1).map(page => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`px-3 py-1 rounded ${
                currentPage === page
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {page}
            </button>
          ))}
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="px-3 py-1 border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Loads Table */}
      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="sm:hidden divide-y divide-slate-200">
          {paginatedLoads.map(load => (
            <div key={load.id} className="p-4 space-y-2" data-testid="load-card">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-blue-600">{load.loadNumber}</span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(load.status)}`}>{(load.status || '').replace('_',' ')}</span>{isLateNotDelivered(load) && <span className="ml-1 px-1.5 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Late: not delivered</span>}
              </div>
              <p className="text-sm text-slate-600">{load.customerName || '—'} · {load.driverName || 'Unassigned'}</p>
              <p className="text-sm text-slate-600">{load.originCity}, {load.originState} → {load.destCity}, {load.destState}</p>
              <p className="text-xs text-slate-500">{load.pickupDate || '—'} → {load.deliveryDate || '—'}</p>
              <div className="flex items-center justify-between">
                <span className="font-medium">{limitedRole ? driverGrossText(load, driverById.get(load.driverId)) : formatCurrency(getLoadRevenue(load))}</span>
                <button onClick={() => handleViewLoad(load)} className="px-3 py-1 text-sm bg-slate-100 rounded">View</button>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Load #</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Trip #</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Status</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Pickup</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Delivery</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Driver</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Truck</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">From</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">To</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">BOL</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Profit</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">RPM</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Total</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {paginatedLoads.length === 0 ? (
                <tr>
                  <td colSpan={15} className="px-4 py-12 text-center text-slate-500">
                    <Box size={40} className="mx-auto mb-2 text-slate-300" />
                    <p>No loads found for this filter.</p>
                    <p className="text-sm mt-1">Loads are created when trips are dispatched from the Load Planner.</p>
                  </td>
                </tr>
              ) : (
                paginatedLoads.map(load => (
                  <tr key={load.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-blue-600">
                      {load.loadNumber}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {load.tripNumber ? (
                        <button
                          onClick={() => onNavigate?.('Trips')}
                          className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                          title={`View Trip ${load.tripNumber}`}
                        >
                          {load.tripNumber}
                        </button>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className={`font-medium ${getStatusColor(load.status)}`}>
                        {load.status.replace('_', ' ').charAt(0).toUpperCase() + load.status.replace('_', ' ').slice(1)}
                      </span>
                      {isTonuLoad(load) && !(Number(load.tonuFee) > 0) && (
                        <span className="block text-xs text-amber-700" title="TONU fee not entered: billing the rate until a fee is entered">TONU fee not entered</span>
                      )}
                      {isLateNotDelivered(load) && (
                        <span className="ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700" title="Delivery date has passed but the load is not marked delivered">
                          Late: not delivered
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {formatDate(load.pickupDate)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {formatDate(load.deliveryDate)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {load.driverName || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {load.truckNumber || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 max-w-[150px] truncate" title={load.customerName || load.brokerName || ''}>
                      {load.customerName || load.brokerName || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {load.originCity}, {load.originState}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {load.destCity}, {load.destState}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {load.bolNumber || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      {limitedRole || !profitByLoadId[load.id] ? '-' : (
                        <span
                          className={profitByLoadId[load.id].profit >= 0 ? 'text-green-700' : 'text-red-700'}
                          title={`Profit per mile ${formatCurrency(profitByLoadId[load.id].profitPerMile)}${profitByLoadId[load.id].fuelEstimate != null ? `, includes fuel estimate ${formatCurrency(profitByLoadId[load.id].fuelEstimate || 0)}` : ', no fuel estimate (no fuel data)'}`}
                        >
                          {formatCurrency(profitByLoadId[load.id].profit)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 text-right">
                      {limitedRole || !profitByLoadId[load.id] ? '-' : formatCurrency(profitByLoadId[load.id].ratePerMile)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-900 text-right font-medium">
                      {limitedRole ? driverGrossText(load, driverById.get(load.driverId)) : formatCurrency(getLoadRevenue(load))}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleViewLoad(load)}
                          className="px-2 py-1 text-xs bg-slate-100 text-slate-700 rounded hover:bg-slate-200 flex items-center gap-1"
                          title="View"
                        >
                          <Eye size={12} />
                          View
                        </button>
                        {canEditLoads && <button
                          onClick={() => handleEditLoad(load)}
                          className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 flex items-center gap-1"
                          title="Edit"
                        >
                          <Edit size={12} />
                          Edit
                        </button>}
                        {canCreateLoads && <button
                          onClick={() => handleCopyLoad(load)}
                          className="px-2 py-1 text-xs bg-slate-100 text-slate-700 rounded hover:bg-slate-200 flex items-center gap-1"
                          title="Copy"
                        >
                          <Copy size={12} />
                          Copy
                        </button>}
                        {canDeleteLoads && <button
                          onClick={() => handleDeleteLoad(load)}
                          className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 flex items-center gap-1"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Load Modal */}
      <ViewLoadModal
        isOpen={viewingLoad !== null}
        onClose={() => setViewingLoad(null)}
        load={viewingLoad}
        driver={driverById.get(viewingLoad?.driverId)}
        limitedRole={limitedRole}
        onEdit={canEditLoads ? () => {
          if (viewingLoad) {
            setEditingLoad(viewingLoad);
            setViewingLoad(null);
          }
        } : undefined}
      />

      {/* Edit Load Modal */}
      <EditLoadModal
        isOpen={editingLoad !== null}
        onClose={() => setEditingLoad(null)}
        load={editingLoad}
        onSave={handleUpdateLoad}
        onLinkToTrip={linkLoadToTrip}
      />
    </div>
  );
};

export default Loads;
