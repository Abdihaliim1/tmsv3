import React, { useState, Suspense, lazy } from 'react';
import {
  Settings, Users, Truck, MapPin, FileDown, Upload, HelpCircle, MessageSquare,
  Headphones, User, ClipboardList, ChevronRight, Wrench, UserCircle, Radio
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import ExportMenu from '../components/ExportMenu';
import { useTenant } from '../context/TenantContext';
import { useTMS } from '../context/TMSContext';
import { calculatePeriodFinancials } from '../services/businessLogic';
import { closeMonthAtomic, reopenMonthAtomic, snapshotDrift, MonthCloseSnapshot, ClosedMonthEntry } from '../services/monthCloseStore';

// Lazy load existing pages
const SettingsPage = lazy(() => import('./Settings'));
const DriversPage = lazy(() => import('./Drivers'));
const FleetPage = lazy(() => import('./Fleet'));
const ImportPage = lazy(() => import('./Import'));
const TasksPage = lazy(() => import('./Tasks'));
const AddressesPage = lazy(() => import('./Addresses'));

// Loading component
const PageLoader = () => (
  <div className="flex items-center justify-center h-64">
    <div className="text-center">
      <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
      <p className="text-slate-500 text-sm">Loading...</p>
    </div>
  </div>
);

// Placeholder component for pages not yet implemented
const PlaceholderPage: React.FC<{ title: string; description: string; icon: React.ReactNode }> = ({
  title,
  description,
  icon,
}) => (
  <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-12">
    <div className="text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h2 className="text-xl font-semibold text-slate-900 mb-2">{title}</h2>
      <p className="text-slate-600">{description}</p>
    </div>
  </div>
);

type SubPage =
  | 'menu'
  | 'employees'
  | 'drivers'
  | 'dispatchers'
  | 'fleet'
  | 'units'
  | 'maintenances'
  | 'addresses'
  | 'dataExport'
  | 'import'
  | 'userGuide'
  | 'faq'
  | 'support'
  | 'profile'
  | 'tasks'
  | 'settings';

interface MenuItem {
  id: SubPage;
  label: string;
  description: string;
  icon: React.ReactNode;
  category: string;
}

const ClosedMonthsCard: React.FC = () => {
  const { companyProfile, setClosedMonthsLocal } = useCompany();
  const { user } = useAuth();
  const { activeTenantId } = useTenant();
  const { loads, expenses, invoices, settlements, factoringCompanies, drivers, employees, trucks } = useTMS();
  const [month, setMonth] = React.useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  });
  const [note, setNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const isAdmin = user?.role === 'admin';
  const closed = (companyProfile.closedMonths || {}) as Record<string, ClosedMonthEntry>;

  // Ask before leaving while a close or reopen is still being saved.
  React.useEffect(() => {
    if (!saving) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saving]);

  /** The month's P&L now, from the same calculation the reports use. */
  const monthNumbers = (key: string): MonthCloseSnapshot => {
    const [y, m] = key.split('-').map(Number);
    const f = calculatePeriodFinancials({
      loads, expenses, settlements, invoices, factoringCompanies, drivers, employees,
      periodStart: new Date(y, m - 1, 1, 0, 0, 0, 0), periodEnd: new Date(y, m, 0, 23, 59, 59, 999),
      trucks: trucks || [],
      defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
    });
    return { revenue: f.revenue, driverPay: f.driverPay, operatingExpenses: f.operatingExpenses,
      factoringFees: f.factoringFees, dispatcherCost: f.dispatcherCost, netProfit: f.netProfit };
  };

  if (!isAdmin) return null;
  const actor = { uid: user?.uid || 'admin', role: user?.role || 'admin' };
  const tenant = activeTenantId || 'default';

  const closeMonth = async () => {
    if (!month || saving) return;
    setSaving(true);
    try {
      // The close, its snapshot and its audit entry are saved together; the list shows the
      // month closed only once the database has it.
      const entry: ClosedMonthEntry = { closedAt: new Date().toISOString(), closedBy: actor.uid,
        ...(note.trim() ? { note: note.trim() } : {}), snapshot: monthNumbers(month) };
      const saved = await closeMonthAtomic(tenant, month, entry, actor);
      setClosedMonthsLocal(saved);
      setNote('');
    } catch (e) {
      alert('The month was NOT closed: ' + (e instanceof Error ? e.message : 'unknown error'));
    } finally {
      setSaving(false);
    }
  };
  const reopenMonth = async (key: string) => {
    if (saving) return;
    const reason = window.prompt(`Reason for reopening ${key}:`);
    if (!reason?.trim()) return;
    setSaving(true);
    try {
      const saved = await reopenMonthAtomic(tenant, key, reason.trim(), actor);
      setClosedMonthsLocal(saved);
    } catch (e) {
      alert('The month was NOT reopened: ' + (e instanceof Error ? e.message : 'unknown error'));
    } finally {
      setSaving(false);
    }
  };
  const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const LINE: Record<keyof MonthCloseSnapshot, string> = { revenue: 'Revenue', driverPay: 'Driver pay',
    operatingExpenses: 'Operating expenses', factoringFees: 'Factoring fees', dispatcherCost: 'Dispatcher cost', netProfit: 'Net profit' };
  return (
    <div className="mb-6 bg-white rounded-lg border border-slate-200 p-5">
      <h2 className="text-lg font-semibold text-slate-900">Closed months</h2>
      <p className="text-sm text-slate-500 mt-1">Money in a closed month cannot be changed until an admin reopens it.</p>
      <div className="flex flex-wrap items-end gap-3 mt-3">
        <div><label htmlFor="closed-month" className="block text-xs text-slate-600 mb-1">Month</label><input id="closed-month" type="month" value={month} onChange={e => setMonth(e.target.value)} className="border rounded px-3 py-2" /></div>
        <div className="flex-1 min-w-[220px]"><label htmlFor="closed-note" className="block text-xs text-slate-600 mb-1">Note</label><input id="closed-note" value={note} onChange={e => setNote(e.target.value)} placeholder="P&L and IFTA checked" className="w-full border rounded px-3 py-2" /></div>
        <button onClick={closeMonth} disabled={saving} className="px-4 py-2 bg-amber-600 text-white rounded disabled:opacity-60">{saving ? 'Saving...' : 'Close month'}</button>
      </div>
      <div className="mt-3 space-y-2">
        {Object.keys(closed).length === 0 && <p className="text-sm text-slate-500">No closed months.</p>}
        {Object.entries(closed).sort().map(([key, entry]) => {
          const drift = snapshotDrift(entry.snapshot, monthNumbers(key));
          return (
            <div key={key} className="border rounded px-3 py-2 text-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{key}</span>{entry.note ? <span className="text-slate-500"> - {entry.note}</span> : null}
                  {entry.snapshot ? <span className="text-slate-500"> · Net at close {money(entry.snapshot.netProfit)}</span> : null}
                </div>
                <button onClick={() => reopenMonth(key)} disabled={saving} className="text-blue-600 hover:underline disabled:opacity-60">Reopen</button>
              </div>
              {drift.length > 0 && (
                <p className="mt-1 text-amber-700" role="alert">
                  Changed since close: {drift.map(d => `${LINE[d.line]} ${money(d.atClose)} then, ${money(d.now)} now`).join('; ')}.
                  Post the correction in an open month.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SettingsMore: React.FC = () => {
  const [currentSubPage, setCurrentSubPage] = useState<SubPage>('menu');
  const { user } = useAuth();
  const { companyProfile } = useCompany();

  const menuItems: MenuItem[] = [
    // Team Management
    {
      id: 'employees',
      label: 'Employees',
      description: 'All employees, roles, and permissions',
      icon: <Users className="w-5 h-5" />,
      category: 'Team Management',
    },
    {
      id: 'drivers',
      label: 'Drivers',
      description: 'Drivers and owner-operators only',
      icon: <UserCircle className="w-5 h-5" />,
      category: 'Team Management',
    },
    {
      id: 'dispatchers',
      label: 'Dispatchers',
      description: 'Dispatcher profiles and commissions',
      icon: <Radio className="w-5 h-5" />,
      category: 'Team Management',
    },

    // Fleet Management
    {
      id: 'fleet',
      label: 'Fleet',
      description: 'Manage trucks and trailers',
      icon: <Truck className="w-5 h-5" />,
      category: 'Fleet Management',
    },
    {
      id: 'units',
      label: 'Units',
      description: 'View and manage all units',
      icon: <Truck className="w-5 h-5" />,
      category: 'Fleet Management',
    },
    {
      id: 'maintenances',
      label: 'Maintenances',
      description: 'Track and schedule maintenance',
      icon: <Wrench className="w-5 h-5" />,
      category: 'Fleet Management',
    },

    // System Settings
    {
      id: 'addresses',
      label: 'Addresses',
      description: 'Manage saved addresses and locations',
      icon: <MapPin className="w-5 h-5" />,
      category: 'System Settings',
    },
    {
      id: 'dataExport',
      label: 'Data Export',
      description: 'Export your data in various formats',
      icon: <FileDown className="w-5 h-5" />,
      category: 'System Settings',
    },
    {
      id: 'import',
      label: 'Import',
      description: 'Import data from external sources',
      icon: <Upload className="w-5 h-5" />,
      category: 'System Settings',
    },
    {
      id: 'settings',
      label: 'System Settings',
      description: 'Configure system preferences',
      icon: <Settings className="w-5 h-5" />,
      category: 'System Settings',
    },

    // Support & Help
    {
      id: 'userGuide',
      label: 'User Guide',
      description: 'Learn how to use TMS Pro',
      icon: <HelpCircle className="w-5 h-5" />,
      category: 'Support & Help',
    },
    {
      id: 'faq',
      label: 'FAQ',
      description: 'Frequently asked questions',
      icon: <MessageSquare className="w-5 h-5" />,
      category: 'Support & Help',
    },
    {
      id: 'support',
      label: 'Support',
      description: 'Contact our support team',
      icon: <Headphones className="w-5 h-5" />,
      category: 'Support & Help',
    },

    // Account
    {
      id: 'profile',
      label: 'Profile',
      description: 'View and edit your profile',
      icon: <User className="w-5 h-5" />,
      category: 'Account',
    },
    {
      id: 'tasks',
      label: 'Tasks',
      description: 'Manage your tasks and to-dos',
      icon: <ClipboardList className="w-5 h-5" />,
      category: 'Account',
    },
  ];

  const categories = ['Team Management', 'Fleet Management', 'System Settings', 'Support & Help', 'Account'];

  const renderSubPage = () => {
    switch (currentSubPage) {
      case 'employees':
        return (
          <Suspense fallback={<PageLoader />}>
            <DriversPage mode="all" />
          </Suspense>
        );
      case 'drivers':
        return (
          <Suspense fallback={<PageLoader />}>
            <DriversPage mode="drivers" />
          </Suspense>
        );
      case 'dispatchers':
        return (
          <Suspense fallback={<PageLoader />}>
            <DriversPage mode="dispatchers" />
          </Suspense>
        );
      case 'fleet':
      case 'units':
        return (
          <Suspense fallback={<PageLoader />}>
            <FleetPage />
          </Suspense>
        );
      case 'maintenances':
        return (
          <PlaceholderPage
            title="Maintenances"
            description="Track maintenance expenses under Expenses (type: maintenance) and Fleet truck status. Full scheduling calendar is planned next."
            icon={<Wrench className="w-8 h-8 text-blue-600" />}
          />
        );
      case 'import':
        return (
          <Suspense fallback={<PageLoader />}>
            <ImportPage />
          </Suspense>
        );
      case 'tasks':
        return (
          <Suspense fallback={<PageLoader />}>
            <TasksPage />
          </Suspense>
        );
      case 'settings':
        return (
          <Suspense fallback={<PageLoader />}>
            <SettingsPage />
          </Suspense>
        );
      case 'dataExport':
        return (
          <div className="bg-white rounded-lg border border-slate-200 p-8 space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Data Export</h2>
            <p className="text-slate-600">Download a tenant snapshot or use the export menu for CSV/JSON backups.</p>
            <ExportMenu />
          </div>
        );
      case 'addresses':
        return (
          <Suspense fallback={<PageLoader />}>
            <AddressesPage />
          </Suspense>
        );
      case 'userGuide':
        return (
          <PlaceholderPage
            title="User Guide"
            description="In-app guide coming soon. For now use Support to contact the team."
            icon={<HelpCircle className="w-8 h-8 text-blue-600" />}
          />
        );
      case 'faq':
        return (
          <PlaceholderPage
            title="FAQ"
            description="FAQ content coming soon."
            icon={<MessageSquare className="w-8 h-8 text-blue-600" />}
          />
        );
      case 'support':
        return (
          <div className="bg-white rounded-lg border border-slate-200 p-8 space-y-3">
            <h2 className="text-2xl font-bold text-slate-900">Support</h2>
            <p className="text-slate-600">Need help with SomTMS?</p>
            <p className="text-sm text-slate-700">Email: <a className="text-blue-600 hover:underline" href="mailto:support@somtms.com">support@somtms.com</a></p>
            <p className="text-sm text-slate-500">Include your company name and a short description of the issue.</p>
          </div>
        );
      case 'profile':
        return (
          <div className="bg-white rounded-lg border border-slate-200 p-8 space-y-4 max-w-xl">
            <h2 className="text-2xl font-bold text-slate-900">Profile</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b pb-2">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{user?.displayName || '-'}</dd>
              </div>
              <div className="flex justify-between border-b pb-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{user?.email || '-'}</dd>
              </div>
              <div className="flex justify-between border-b pb-2">
                <dt className="text-slate-500">App Role</dt>
                <dd className="font-medium text-slate-900">{user?.role || '-'}</dd>
              </div>
              <div className="flex justify-between border-b pb-2">
                <dt className="text-slate-500">Company</dt>
                <dd className="font-medium text-slate-900">{companyProfile?.companyName || '-'}</dd>
              </div>
            </dl>
          </div>
        );
      default:
        return null;
    }
  };

  if (currentSubPage !== 'menu') {
    return (
      <div className="space-y-6">
        <button
          onClick={() => setCurrentSubPage('menu')}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-4"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
          Back to Settings & More
        </button>
        {renderSubPage()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Settings & More</h1>
        <p className="text-gray-600 mt-1">Manage your account, team, fleet, and system settings</p>
      </div>

      <div className="space-y-6">
        <ClosedMonthsCard />
        {categories.map((category) => {
          const categoryItems = menuItems.filter((item) => item.category === category);
          if (categoryItems.length === 0) return null;

          return (
            <div key={category}>
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">{category}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {categoryItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentSubPage(item.id)}
                    className="flex items-start gap-3 p-4 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:shadow-sm text-left transition-all"
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{item.label}</span>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                      <p className="text-sm text-slate-500 mt-0.5">{item.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SettingsMore;
