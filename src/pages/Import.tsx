import { importedExpenseExtras } from '../services/importCsv';
import { stripCsvGuard } from '../services/dataSafety';
import { isDuplicateLoadNumber, duplicateSkipResult } from '../services/importDuplicates';
import { defaultExpenseDate } from '../utils/dateOnly';
import { LOAD_IMPORT_MONEY_FIELDS, importedLoadFields, importedLoadBroker, csvRowsToObjects, normalizeImportedLoadStatus, parseImportedMiles, skippedRowsCsvFromErrors, shouldAutoHideImportResult, IMPORT_ERRORS_SHOWN, clearedImportState, mapImportColumns, validateNonNegativeImportNumber, validateImportRowNumbers } from '../services/importCsv';
import { runImportFilesWithHistory, runImportRows, importHistoryStatus } from '../services/importRunner';
import React, { useState, useRef, useEffect } from 'react';
import { Upload, Download, X, CheckCircle, FileText, Database, Cloud, BarChart3 } from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { LoadStatus, NewLoadInput, NewEmployeeInput, NewExpenseInput, NewTruckInput, NewBrokerInput } from '../types';
import { generateLoadNumber } from '../utils/idGenerator';

interface ImportHistory {
  id: string;
  dateTime: string;
  type: string;
  source: string;
  total: number;
  success: number;
  warnings: number;
  errors: number;
}

interface FieldMapping {
  [fileColumn: string]: string;
}

const Import: React.FC = () => {
  const {
    loads,
    employees,
    trucks,
    trailers,
    brokers,
    addLoad,
    addEmployee,
    addExpense,
    addTruck,
    addBroker,
  } = useTMS();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dataType, setDataType] = useState<'loads' | 'drivers' | 'customers' | 'expenses' | 'fleet'>('loads');
  const [skipDuplicates, setSkipDuplicates] = useState(false);
  const [validateData, setValidateData] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [fieldMapping, setFieldMapping] = useState<FieldMapping>({});
  const [showFieldMapping, setShowFieldMapping] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [importProgress, setImportProgress] = useState({
    visible: false,
    status: '',
    percentage: 0,
    total: 0,
    success: 0,
    warnings: 0,
    errors: 0,
    errorList: [] as string[]
  });
  const [importHistory, setImportHistory] = useState<ImportHistory[]>([]);
  const [datStatus, setDatStatus] = useState<'Not Configured' | 'Connected'>('Not Configured');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadImportHistory();
    checkDATStatus();
  }, []);

  const loadImportHistory = () => {
    const history = localStorage.getItem('importHistory');
    if (history) {
      setImportHistory(JSON.parse(history));
    }
  };

  const checkDATStatus = () => {
    const apiKey = localStorage.getItem('datApiKey');
    if (apiKey) {
      setDatStatus('Connected');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = (files: File[]) => {
    const validFiles = files.filter(f => f.name.toLowerCase().endsWith('.csv'));
    const rejected = files.filter(f => !f.name.toLowerCase().endsWith('.csv'));
    if (rejected.length) alert('CSV only. Excel files are not supported.');
    if (validFiles.length) setSelectedFiles(prev => [...prev, ...validFiles]);
  };

  const parseFile = async (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          
          if (file.name.endsWith('.csv')) {
            const data = csvRowsToObjects(text).map(row =>
              Object.fromEntries(Object.entries(row).map(([k, v]) => [k, stripCsvGuard(v)]))
            );
            if (data.length === 0 && !text.trim()) {
              reject(new Error('Empty file'));
              return;
            }
            resolve(data);
          } else {
            // For Excel files, we'll need a library - for now, show error
            reject(new Error('Excel files require additional library. Please use CSV format.'));
          }
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = reject;
      
      if (file.name.endsWith('.csv')) {
        reader.readAsText(file);
      } else {
        reader.readAsBinaryString(file);
      }
    });
  };

  const getSystemFields = (type: string): { [key: string]: string[] } => {
    const fields: { [key: string]: { [key: string]: string[] } } = {
      loads: {
        loadNumber: ['loadnumber', 'load', 'pro', 'pronumber', 'customloadnumber'],
        status: ['status', 'loadstatus'],
        originCity: ['origincity', 'origin', 'pickupcity', 'fromcity'],
        originState: ['originstate', 'pickupstate', 'fromstate'],
        destCity: ['destcity', 'destinationcity', 'deliverycity', 'tocity'],
        destState: ['deststate', 'destinationstate', 'deliverystate', 'tostate'],
        rate: ['rate', 'price', 'amount', 'revenue'],
        ...LOAD_IMPORT_MONEY_FIELDS,
        miles: ['miles', 'mileage', 'distance'],
        customerName: ['customer', 'customername', 'broker', 'brokername'],
        pickupDate: ['pickupdate', 'pickup', 'shipdate'],
        deliveryDate: ['deliverydate', 'delivery', 'deldate'],
        driverName: ['driver', 'drivername'],
        driverId: ['driverid'],
        dispatcherName: ['dispatcher', 'dispatchername'],
        dispatcherId: ['dispatcherid'],
        truckNumber: ['truck', 'trucknumber', 'unit'],
        truckId: ['truckid'],
        trailerNumber: ['trailer', 'trailernumber'],
        trailerId: ['trailerid'],
      },
      drivers: {
        firstName: ['firstname', 'first', 'fname'],
        lastName: ['lastname', 'last', 'lname'],
        phone: ['phone', 'phonenumber', 'mobile', 'cell'],
        email: ['email', 'emailaddress'],
        employeeType: ['employeetype', 'type', 'classification', 'drivertype']
      },
      expenses: {
        type: ['type', 'category', 'expensetype'],
        amount: ['amount', 'cost', 'price'],
        date: ['date', 'expensedate', 'transactiondate'],
        description: ['description', 'desc', 'notes', 'memo'],
        state: ['state', 'fuelstate'],
        gallons: ['gallons', 'gal', 'fuelgallons'],
        truck: ['truck', 'trucknumber', 'unit', 'unitnumber'],
        status: ['status', 'approval'],
        paidBy: ['paidby', 'payer'],
        vendor: ['vendor', 'shop', 'merchant']
      },
      customers: {
        name: ['name', 'customername', 'companyname', 'brokername'],
        address: ['address', 'streetaddress', 'street'],
        city: ['city'],
        state: ['state'],
        zipCode: ['zip', 'zipcode', 'postalcode'],
        phone: ['phone', 'phonenumber', 'telephone'],
        email: ['email', 'emailaddress']
      },
      fleet: {
        truckNumber: ['trucknumber', 'unitnumber', 'truck'],
        make: ['make', 'manufacturer'],
        model: ['model'],
        year: ['year', 'modelyear']
      }
    };
    return fields[type] || {};
  };

  const autoDetectMapping = (firstRow: any, type: string): FieldMapping => {
    const systemFields = getSystemFields(type) as Record<string, string[]>;
    return mapImportColumns(Object.keys(firstRow || {}), systemFields) as FieldMapping;
  };

  const startFileImport = async () => {
    if (selectedFiles.length === 0) {
      alert('Please select a file first');
      return;
    }

    let data: any[] | null = null;
    let firstError = '';
    for (const file of selectedFiles) {
      try {
        const parsed = await parseFile(file);
        if (parsed && parsed.length > 0) { data = parsed; break; }
      } catch (error) {
        firstError = error instanceof Error ? error.message : 'Unknown error';
      }
    }
    if (!data) {
      alert(firstError ? `No importable rows. ${firstError}` : 'No data found in file');
      return;
    }
    const mapping = autoDetectMapping(data[0], dataType);
    setFieldMapping(mapping);
    setParsedData(data);
    if (validateData) setShowFieldMapping(true);
    else setShowPreview(true);
  };

  const transformData = (data: any[]): any[] => {
    return data.map(row => {
      const transformed: any = {};
      Object.entries(fieldMapping).forEach(([fileCol, sysField]) => {
        transformed[sysField] = typeof row[fileCol] === 'string' ? stripCsvGuard(row[fileCol]) : row[fileCol];
      });
      return transformed;
    });
  };

  const normalizeImportDate = (raw: unknown): string => {
    if (raw == null || raw === '') return '';
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.split('T')[0];
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const resolveDriver = (row: any) => {
    if (row.driverId && employees.some(e => e.id === row.driverId)) {
      const e = employees.find(x => x.id === row.driverId)!;
      return { driverId: e.id, driverName: `${e.firstName} ${e.lastName}`.trim() };
    }
    const name = String(row.driverName || '').trim().toLowerCase();
    if (!name) return { driverId: undefined, driverName: undefined };
    const match = employees.find(e =>
      (e.employeeType === 'driver' || e.employeeType === 'owner_operator') &&
      `${e.firstName} ${e.lastName}`.trim().toLowerCase() === name
    );
    return match
      ? { driverId: match.id, driverName: `${match.firstName} ${match.lastName}`.trim() }
      : { driverId: undefined, driverName: String(row.driverName).trim() };
  };

  const resolveDispatcher = (row: any) => {
    if (row.dispatcherId && employees.some(e => e.id === row.dispatcherId)) {
      const e = employees.find(x => x.id === row.dispatcherId)!;
      return { dispatcherId: e.id, dispatcherName: `${e.firstName} ${e.lastName}`.trim() };
    }
    const name = String(row.dispatcherName || '').trim().toLowerCase();
    if (!name) return { dispatcherId: undefined, dispatcherName: undefined };
    const match = employees.find(e =>
      e.employeeType === 'dispatcher' &&
      `${e.firstName} ${e.lastName}`.trim().toLowerCase() === name
    );
    return match
      ? { dispatcherId: match.id, dispatcherName: `${match.firstName} ${match.lastName}`.trim() }
      : { dispatcherId: undefined, dispatcherName: String(row.dispatcherName).trim() };
  };

  const resolveTruck = (row: any) => {
    if (row.truckId && trucks.some(t => t.id === row.truckId)) {
      const t = trucks.find(x => x.id === row.truckId)!;
      return { truckId: t.id, truckNumber: t.truckNumber || t.number };
    }
    const num = String(row.truckNumber || '').trim().toLowerCase();
    if (!num) return { truckId: undefined, truckNumber: undefined };
    const match = trucks.find(t =>
      String(t.truckNumber || t.number || '').trim().toLowerCase() === num
    );
    return match
      ? { truckId: match.id, truckNumber: match.truckNumber || match.number }
      : { truckId: undefined, truckNumber: String(row.truckNumber).trim() };
  };

  const resolveTrailer = (row: any) => {
    if (row.trailerId && trailers.some(t => t.id === row.trailerId)) {
      const t = trailers.find(x => x.id === row.trailerId)!;
      return { trailerId: t.id, trailerNumber: t.trailerNumber || t.number };
    }
    const num = String(row.trailerNumber || '').trim().toLowerCase();
    if (!num) return { trailerId: undefined, trailerNumber: undefined };
    const match = trailers.find(t =>
      String(t.trailerNumber || t.number || '').trim().toLowerCase() === num
    );
    return match
      ? { trailerId: match.id, trailerNumber: match.trailerNumber || match.number }
      : { trailerId: undefined, trailerNumber: String(row.trailerNumber).trim() };
  };

  const importRow = async (type: string, row: any, skipDup: boolean): Promise<string> => {
    try {
      if (type === 'loads') {
        const loadNumber = String(row.loadNumber || '').trim() || generateLoadNumber();

        if (skipDup && isDuplicateLoadNumber(loads, loadNumber)) {
          return `warning:Duplicate load number ${loadNumber} (skipped)`;
        }

        const pickupDate = normalizeImportDate(row.pickupDate);
        const deliveryDate = normalizeImportDate(row.deliveryDate);
        if (pickupDate && deliveryDate && deliveryDate < pickupDate) {
          return `Load ${loadNumber}: delivery date is before pickup date`;
        }

        const numberError = validateImportRowNumbers('loads', row);
        if (numberError) return `Load ${loadNumber}: ${numberError}`;
        const milesCheck = parseImportedMiles(row.miles);
        if (!milesCheck.ok) return `Load ${loadNumber}: ${milesCheck.error}`;
        const driver = resolveDriver(row);
        const dispatcher = resolveDispatcher(row);
        const truck = resolveTruck(row);
        const trailer = resolveTrailer(row);

        const newLoad: NewLoadInput = {
          loadNumber,
          status: normalizeImportedLoadStatus(row.status),
          importedAsDelivered: normalizeImportedLoadStatus(row.status) === 'delivered',
          customerName: row.customerName || 'Imported Customer',
          originCity: row.originCity || '',
          originState: row.originState || '',
          destCity: row.destCity || '',
          destState: row.destState || '',
          ...importedLoadFields(row),
          ...importedLoadBroker(row.customerName, brokers || []),
          miles: parseImportedMiles(row.miles).value,
          pickupDate: pickupDate || undefined,
          deliveryDate: deliveryDate || undefined,
          driverId: driver.driverId,
          driverName: driver.driverName,
          dispatcherId: dispatcher.dispatcherId,
          dispatcherName: dispatcher.dispatcherName,
          truckId: truck.truckId,
          truckNumber: truck.truckNumber,
          trailerId: trailer.trailerId,
          trailerNumber: trailer.trailerNumber,
        };

        await Promise.resolve(addLoad(newLoad));
        return 'success';
      } else if (type === 'drivers') {
        if (!row.firstName || !row.lastName) {
          return 'Missing required fields: firstName, lastName';
        }

        if (skipDup && employees.find(e =>
          e.firstName === row.firstName && e.lastName === row.lastName)) {
          return 'warning';
        }

        const newEmployee: NewEmployeeInput = {
          firstName: row.firstName,
          lastName: row.lastName,
          phone: row.phone || '',
          email: row.email || '',
          employeeType: (row.employeeType || 'driver') as any,
          type: (row.employeeType || 'driver') === 'owner_operator' ? 'OwnerOperator' : 'Company',
          status: 'active'
        };

        await Promise.resolve(addEmployee(newEmployee));
        return 'success';
      } else if (type === 'expenses') {
        if (!row.amount || !row.type) {
          return 'Missing required fields: amount, type';
        }

        const newExpense: NewExpenseInput = {
          type: row.type,
          category: row.type,
          amount: (() => {
            const numberError = validateImportRowNumbers('expenses', row);
            if (numberError) throw new Error(numberError);
            return Number(row.amount);
          })(),
          date: normalizeImportDate(row.date) || defaultExpenseDate(),
          description: row.description || '',
          ...importedExpenseExtras(row, trucks),
          state: row.state ? String(row.state).toUpperCase() : undefined,
          gallons: row.gallons ? Number(row.gallons) : undefined,
        };

        await Promise.resolve(addExpense(newExpense));
        return 'success';
      } else if (type === 'customers') {
        if (!row.name) {
          return 'Missing required field: name';
        }

        if (skipDup && brokers.find(b => b.name.toLowerCase() === row.name.toLowerCase())) {
          return 'warning';
        }

        const newBroker: NewBrokerInput = {
          name: row.name,
          address: row.address || '',
          city: row.city || '',
          state: row.state || '',
          zipCode: row.zipCode || '',
          phone: row.phone || '',
          email: row.email || '',
          notes: row.notes || ''
        };

        await Promise.resolve(addBroker(newBroker));
        return 'success';
      } else if (type === 'fleet') {
        if (!row.truckNumber) {
          return 'Missing required field: truckNumber';
        }

        if (skipDup && trucks.find(t => t.number === row.truckNumber || t.truckNumber === row.truckNumber)) {
          return 'warning';
        }

        const newTruck: NewTruckInput = {
          truckNumber: row.truckNumber,
          number: row.truckNumber, // Alias
          licensePlate: row.licensePlate || '',
          make: row.make || '',
          model: row.model || '',
          year: parseInt(row.year || '0') || 0,
          vin: row.vin || '',
          status: 'available',
          ownerType: 'owned',
          ownership: 'owned' // Alias
        };

        await Promise.resolve(addTruck(newTruck));
        return 'success';
      }
      return 'success';
    } catch (err: any) {
      const message = err?.message || 'Unknown error';
      if (type === 'loads') {
        const dup = duplicateSkipResult(message, String(row.loadNumber || '').trim(), skipDup);
        if (dup) return dup;
      }
      return message;
    }
  };

  const confirmImport = async () => {
    setShowPreview(false);
    setShowFieldMapping(false);
    setImportProgress({
      visible: true,
      status: 'Processing...',
      percentage: 0,
      total: 0,
      success: 0,
      warnings: 0,
      errors: 0,
      errorList: []
    });

    let total = 0, success = 0, warnings = 0, errors = 0;
    const errorList: string[] = [];

    let counted: Awaited<ReturnType<typeof runImportFilesWithHistory>> | undefined;
    try {
    counted = await runImportFilesWithHistory({
      files: selectedFiles,
      type: dataType.charAt(0).toUpperCase() + dataType.slice(1),
      source: selectedFiles.map(f => f.name).join(', '),
      getName: (file) => file.name,
      importFile: async (file) => {
        const data = await parseFile(file);
        const transformed = transformData(data);
        total += transformed.length;
        const rows = await runImportRows({
          rows: transformed, startRow: 2,
          importRow: (row) => importRow(dataType, row, skipDuplicates),
          onProgress: (done, ok, warn, errCount, errList) => {
            const progress = ((success + warnings + errors + done) / Math.max(total, 1)) * 100;
            setImportProgress({ visible:true, status:'Processing...', percentage:Math.round(progress), total,
              success: success + ok, warnings: warnings + warn, errors: errors + errCount, errorList: errList.slice(-10) });
          },
        });
        return { ...rows, total: transformed.length };
      },
      onHistory: (entry) => {
        setImportHistory(prev => {
          const updated = [entry as ImportHistory, ...prev].slice(0, 20);
          localStorage.setItem('importHistory', JSON.stringify(updated));
          return updated;
        });
      },
    });
    success += counted.success; warnings += counted.warnings; errors += counted.errors;
    errorList.push(...counted.errorList);
    } finally {
      setImportProgress(prev => ({
        ...prev,
        status: errors > 0 ? 'Finished with errors' : 'Complete!',
        success, warnings, errors, errorList: [...errorList]
      }));
    }

    // Keep the result (and its skipped-rows CSV) on screen when rows were skipped.
    if (shouldAutoHideImportResult(errors)) {
      setTimeout(() => {
        setImportProgress(prev => ({ ...prev, visible: false }));
        setSelectedFiles([]);
        setParsedData([]);
        setFieldMapping({});
      }, 5000);
    }
  };

  const downloadTemplate = () => {
    const templates: { [key: string]: string[][] } = {
      loads: [["Load Number", "Origin City", "Origin State", "Destination City", "Destination State", "Rate", "Miles", "Customer Name", "Pickup Date", "Delivery Date", "Driver Name", "Dispatcher Name", "Truck Number", "Trailer Number"]],
      drivers: [["First Name", "Last Name", "Phone", "Email", "Employee Type"]],
      expenses: [["Type", "Amount", "Date", "Description"]],
      customers: [["Name", "Address", "City", "State", "Zip Code", "Phone", "Email"]],
      fleet: [["Truck Number", "Make", "Model", "Year", "VIN"]]
    };

    const data = templates[dataType] || templates.loads;
    const csv = data.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ATS_${dataType}_Import_Template.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const stats = importHistory.reduce((acc, entry) => {
    acc.total += 1;
    if (importHistoryStatus(entry) === 'Success') acc.success += 1;
    else acc.failed += 1;
    return acc;
  }, { total: 0, success: 0, failed: 0 });

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white shadow-sm border-b mb-6 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Data Import</h1>
            <p className="text-slate-600 mt-2">Import data from files or external sources</p>
          </div>
          <button
            onClick={downloadTemplate}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
          >
            <Download size={18} />
            Download Template
          </button>
        </div>
      </div>

      {/* Import Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* File Import */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText size={20} />
            File Import
          </h3>
          
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer mb-4 transition-colors ${
              isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-blue-400'
            }`}
          >
            <Upload size={48} className="mx-auto mb-4 text-slate-400" />
            <p className="text-lg font-medium text-slate-700 mb-2">Drop files here or click to browse</p>
            <p className="text-sm text-slate-500">CSV files up to 50MB</p>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".csv"
              multiple
              onChange={handleFileSelect}
            />
          </div>

          {selectedFiles.length > 0 && (
            <div className="mb-4 space-y-2">
              {selectedFiles.map((file, index) => (
                <div key={index} className="flex items-center justify-between bg-slate-50 p-2 rounded">
                  <span className="text-sm text-slate-700">{file.name}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFiles(prev => prev.filter((_, i) => i !== index));
                    }}
                    className="text-red-600 hover:text-red-800"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data Type</label>
              <select
                value={dataType}
                onChange={(e) => { setDataType(e.target.value as any); const blank = clearedImportState(); setSelectedFiles(blank.selectedFiles); setParsedData(blank.parsedData); setFieldMapping(blank.fieldMapping); setShowFieldMapping(false); setShowPreview(false); }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="loads">Loads</option>
                <option value="drivers">Drivers</option>
                <option value="customers">Customers / Brokers</option>
                <option value="expenses">Expenses</option>
                <option value="fleet">Fleet</option>
              </select>
            </div>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-slate-700">Skip duplicates</span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={validateData}
                onChange={(e) => setValidateData(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-slate-700">Validate data before import</span>
            </label>
            <button
              onClick={startFileImport}
              className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
            >
              <Upload size={18} />
              Start Import
            </button>
          </div>
        </div>

        {/* DAT Integration */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Database size={20} />
            DAT Load Board
          </h3>
          <div className="flex justify-between items-center mb-3">
            <span className="font-medium text-slate-700">Status</span>
            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
              datStatus === 'Connected' 
                ? 'bg-green-100 text-green-800' 
                : 'bg-slate-100 text-slate-800'
            }`}>
              {datStatus}
            </span>
          </div>
          <button
            onClick={() => {
              const key = prompt('Enter DAT API Key:');
              if (key) {
                localStorage.setItem('datApiKey', key);
                setDatStatus('Connected');
                alert('DAT API Key saved');
              }
            }}
            className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 mb-2 flex items-center justify-center gap-2"
          >
            <Cloud size={18} />
            Configure API Key
          </button>
          <p className="text-xs text-slate-500 text-center mt-2">
            DAT integration coming soon
          </p>
        </div>

        {/* Import Stats */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <BarChart3 size={20} />
            Import Statistics
          </h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Total Imports</span>
              <span className="text-2xl font-bold text-blue-600">{stats.total}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Successful</span>
              <span className="text-2xl font-bold text-green-600">{stats.success}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Failed</span>
              <span className="text-2xl font-bold text-red-600">{stats.failed}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Field Mapping Modal */}
      {showFieldMapping && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Map Fields</h3>
              <button
                onClick={() => setShowFieldMapping(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={24} />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Map your file columns to system fields</p>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">File Column</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">System Field</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Sample Value</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedData.length > 0 && Object.keys(parsedData[0]).map((col) => (
                    <tr key={col} className="border-t hover:bg-slate-50">
                      <td className="px-4 py-2 text-sm font-medium">{col}</td>
                      <td className="px-4 py-2">
                        <select
                          value={fieldMapping[col] || ''}
                          onChange={(e) => {
                            const newMapping = { ...fieldMapping };
                            if (e.target.value) {
                              newMapping[col] = e.target.value;
                            } else {
                              delete newMapping[col];
                            }
                            setFieldMapping(newMapping);
                          }}
                          className="w-full px-2 py-1 border rounded"
                        >
                          <option value="">-- Skip --</option>
                          {Object.keys(getSystemFields(dataType)).map(field => (
                            <option key={field} value={field}>{field}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600">
                        {String(parsedData[0][col] || '').substring(0, 30)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowFieldMapping(false)}
                className="px-4 py-2 border rounded-md"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowFieldMapping(false);
                  setShowPreview(true);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Apply Mapping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Preview Data</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={24} />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Review your data before importing (showing first 10 rows)</p>
            <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
              <table className="min-w-full">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    {parsedData.length > 0 && Object.keys(transformData(parsedData.slice(0, 1))[0] || {}).map(col => (
                      <th key={col} className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transformData(parsedData.slice(0, 10)).map((row, index) => (
                    <tr key={index} className="border-t">
                      {Object.values(row).map((val: any, i) => (
                        <td key={i} className="px-4 py-2 text-sm">
                          {String(val || '').substring(0, 50)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {validateData && (() => {
              const rows = transformData(parsedData.slice(0, 10));
              const errors = rows.map((row, i) => ({ row: i + 2, error: validateImportRowNumbers(dataType, row) })).filter(e => e.error);
              if (!errors.length) return null;
              return (
                <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {errors.map(e => <div key={e.row}>Row {e.row}: {e.error}</div>)}
                </div>
              );
            })()}
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowPreview(false)}
                className="px-4 py-2 border rounded-md"
              >
                Cancel
              </button>
              <button
                onClick={confirmImport}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center gap-2"
              >
                <CheckCircle size={18} />
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Progress */}
      {importProgress.visible && (
        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <div className="flex justify-between mb-4">
            <h3 className="text-lg font-semibold">Import Progress</h3>
            <button
              onClick={() => setImportProgress(prev => ({ ...prev, visible: false }))}
              className="text-red-600"
            >
              <X size={20} />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>{importProgress.status}</span>
                <span>{importProgress.percentage}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3">
                <div
                  className="bg-blue-600 h-3 rounded-full transition-all"
                  style={{ width: `${importProgress.percentage}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4 text-center text-sm">
              <div>
                <div className="text-2xl font-bold text-blue-600">{importProgress.total}</div>
                <div>Total</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">{importProgress.success}</div>
                <div>Success</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-yellow-600">{importProgress.warnings}</div>
                <div>Warnings</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-600">{importProgress.errors}</div>
                <div>Errors</div>
              </div>
            </div>
            {importProgress.errorList.length > 0 && (
              <div className="mt-4 max-h-40 overflow-y-auto">
                <h4 className="font-semibold text-red-600 mb-2">Errors{importProgress.errorList.length > IMPORT_ERRORS_SHOWN ? ` (last ${IMPORT_ERRORS_SHOWN} of ${importProgress.errorList.length}; the CSV has all)` : ''}:</h4>
                <ul className="text-sm text-red-600 space-y-1">
                  {importProgress.errorList.slice(-IMPORT_ERRORS_SHOWN).map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => {
                  const csv = skippedRowsCsvFromErrors(importProgress.errorList);
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                  a.download = 'skipped-rows.csv'; a.click();
                }} className="mt-2 px-3 py-1 bg-red-600 text-white rounded text-sm">Download skipped rows CSV</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Imports */}
      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b">
          <h3 className="text-lg font-semibold">Recent Imports</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Source</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Records</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {importHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No import history yet
                  </td>
                </tr>
              ) : (
                importHistory.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-6 py-4 text-sm">
                      {new Date(entry.dateTime).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm">{entry.type}</td>
                    <td className="px-6 py-4 text-sm">{entry.source}</td>
                    <td className="px-6 py-4 text-sm">{entry.total}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        importHistoryStatus(entry) === 'Success'
                          ? 'bg-green-100 text-green-800'
                          : importHistoryStatus(entry) === 'Partial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                      }`}>
                        {importHistoryStatus(entry)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Import;

